import Stream, { Readable, PassThrough } from 'node:stream'

import ZipArchive_ from '../archivers/ZipArchive.js'

// `WritableStream` doesn't work well with `archiver`.
// It breaks in certain cases. Use `PassThrough` stream instead.
// https://github.com/archiverjs/node-archiver/issues/336
// https://github.com/catamphetamine/archiver-bug
// import { WritableStream } from 'memory-streams'

export default class ZipArchive {
  /**
   * @param {object} [options] — Node.js `zlib` options such as compression level. https://nodejs.org/api/zlib. Example: `{ zlib: { level: 9 } }`.
   */
  constructor(options) {
    const archive = new ZipArchive_(options)

    this._archive = archive

    // Create a readable stream.
    // this._stream = new WritableStream()
    this._stream = new PassThrough()

    // `.stream` is a public property and is a "lazy" version of `this._stream`.
    // It will only run the code inside the function body when it actually starts being read from.
    let streamStarted = false
    let errorBeforeStreamStarted
    this.stream = createLazyReadableStream(() => {
      streamStarted = true
      if (errorBeforeStreamStarted) {
        // Forward the error to the archive instance.
        // It will automatically `.abort()` the creation of the archive
        // and emit error in the returned stream.
        archive.emit('error', errorBeforeStreamStarted)
      }
      // `archive` stream will start piping the data after calling `.finalize()`.
      // Because we're already inside a `yield*` generator, any "error" events
      // that're emitted by `this._stream` at this point will simply bubble up to `this.stream`.
      // So if a developer attaches an "error" listener to `this.stream`, it will be sufficient
      // to pevent "Unhandled error" crashes, and it wouldn't require adding an additional
      // "error" listener to `this._stream`.
      else {
        // `.finalize()` starts the process of emitting archive data.
        //
        // `.finalize()` also returns some kind of `Promise` but it's some kind of a weird one
        // and is not meant to be `await`ed or anything like that.
        // https://github.com/archiverjs/node-archiver/issues/772
        //
        archive.finalize()
      }
      // Return the actual readable stream.
      return this._stream
    })

    // `this.stream` will not be intercepting errors of `this._stream`
    // until somebody starts actually reading from `this.stream`.
    // That's comes from the definition of a "lazy" stream.
    // Because of that, in order to prevent any premature errors
    // from crashing the Node.js process with an "Unhandled error",
    // a "swallowing" error handler has to be added on `this._stream`.
    // Adding such an error handler won't prevent `this._stream`'s errors
    // from bubbling up to `this.stream` after it starts being read from.
    this._stream.on('error', (error) => {
      if (!streamStarted) {
        errorBeforeStreamStarted = error
      }
    })

    // "On abort" listeners.
    this._abortListeners = []

    // `archive` has a `.pipe()` method which kinda makes it usable as a readable stream.
    // Although it's still not a "proper" implementation of a `Readable` stream.
    // https://github.com/archiverjs/node-archiver/issues/765
    // To get a "proper" implementation of a `Readable` stream, people use a workaround:
    // `const passThroughStream = new PassThrough()` and then `archive.pipe(passThroughStream)`.

    // An alternative way of how to create a `ReadableStream` from an `archive`.
    // https://github.com/archiverjs/node-archiver/issues/759
    //
    // const readableStream = new ReadableStream({
    //   start(controller) {
    //     archive.on('data', chunk => controller.enqueue(chunk));
    //     archive.on('end', () => controller.close());
    //     archive.on('error', error => controller.error(error));
    //
    //     archive.append(...);
    //     archive.append(...);
    //     archive.finalize();
    //   }
    // });

    // The size of the resulting archive (in bytes).
    // Is `undefined` until the archive has been written.
    this.size = undefined

    // A `Promise<void>` that resolves when the archive has been written.
    this._promise = new Promise((resolve, reject) => {
      // Listens for all archive data to be written.
      // "close" event is fired when all data has been written.
      //
      // P.S. Not all stream types are guaranteed to emit the "close" event.
      // For example, a standard `process.stdout` stream may stay open
      // for the life of the process and not output a "close" event,
      // but an `fs.createWriteStream()` will typically emit a "close" event.
      //
      // In Node.js streams, the "finish" event signifies that all data has been
      // successfully flushed to the underlying system, while the "close" event
      // indicates that the stream's underlying resource (like a file descriptor)
      // has been fully shut down. The "finish" event always occurs before the "close" event
      // in a normal, successful operation.
      //
      // If you need to know when you can safely perform an action that requires
      // all data to be persisted (like reading a file you just wrote), you should
      // wait for the "close" event. If you only need to know when you can stop writing
      // more data to the stream, the finish "event" is sufficient.
      //
      this._stream.on('close', () => {
        this.size = archive.pointer()
        resolve()
      })

      // Catch "warnings":
      // * `ArchiverError("DIRECTORYNOTSUPPORTED")` — When the type of archive doesn't support creating directories inside of it.
      // * `ArchiverError("SYMLINKNOTSUPPORTED")` — When the type of archive doesn't support creating symlinks inside of it.
      // * `ArchiverError("ENTRYNOTSUPPORTED")` — When the type of archive doesn't support adding a particular "entry" to it: one that's neither a file, nor a directory, nor a symlink. This seems to be some kind of "future proofing".
      // * `fs.lstat()` errors, such as `{ code: "ENOENT" }` when the file is not found. `Archiver` calls `fs.lstat()` on every `.append(filepath, object)` call in order to determine the file size. After the file size has been determined, it puts the file to the "main queue" for writing it inside the archive.
      archive.on('warning', function(error) {
        // Just treat any "warnings" as "errors".
        archive.emit('error', error)
        // The following code sample is from `archiver` README:
        // if (error.code === 'ENOENT') {
        //   // `ENOENT` errors happen when a file or folder doesn't exist.
        //   // It's not clear what are the cases when it could happen.
        //   // And it's not clear why they're dismissed as unimportant here.
        //   console.warn(error)
        // } else {
        //   reject(error)
        // }
      })

      // Catch errors.
      let hasErrored = false
      archive.on('error', (error) => {
        // Prevents infinite recursion, because calling `archive.abort()`
        // emits an "error" event of its own on the `archive` instance.
        if (hasErrored) {
          return
        }
        hasErrored = true
        // Call abort listeners, if any.
        for (const listener of this._abortListeners) {
          listener()
        }
        // Abort the creation of a `.zip` archive.
        // In other words, it won't proceed to processing any further entries.
        archive.abort()
        // Destroy the destination stream, with the error.
        if (!this._stream.destroyed) {
          this._stream.destroy(error)
        }
        // Reject the `Promise`.
        reject(error)
      })

      // Pipe archive data to the output stream.
      // Any streaming events will only start being emitted
      // after `archive.finalize()` method is called.
      archive.pipe(this._stream)
    })
  }

  /**
   * Adds "on  abort" listener.
   * Such listener could perform any additional clean-up in case when the creation
   * of the archive is aborted, such as when there's an error. Here, it could `.destroy()`
   * any `Readable` streams that have been `.add()`ed, in case they aren't already `.destroyed`.
   * @param {() => void} listener
   */
  onAbort(listener) {
    this._abortListeners.push(listener)
  }

  /**
   * @param {(stream.Readable|Buffer|string)} content
   * @param {string} internalPath — Path inside the archive
   */
  add(content, internalPath) {
    if (content instanceof Stream) {
      // `Stream` is allowed.
      // Attach "error" event handlers because `node-archiver` doesn't do that automatically for some reason.
      // They said that it only attaches an "error" event at the time it actually starts processing a given entry,
      // but my test conducted that it doesn't even do that, and the default behavior not only doesn't catch
      // the "error" events that occur while an entry is waiting in the queue to be processed, but also the "error"
      // events that occur while an entry is being actively processed.
      content.on('error', (error) => {
        // Forward the error to the archive instance.
        // It will automatically `.abort()` the creation of the archive.
        this._archive.emit('error', error)
      })
    } else if (content instanceof Buffer) {
      // `Buffer` is allowed.
    } else if (typeof content === 'string') {
      // `string` is allowed.
    } else {
      const message = 'Unsupported type of content attempted to be added to a .zip archive'
      console.log(message + ':')
      console.log(content)
      throw new Error(message)
    }
    this._archive.append(content, { name: internalPath })
  }

  /**
   * @param {string} pathToFile — Path to file in the filesystem
   * @param {string} internalPath — Path inside the archive
   */
  includeFile(pathToFile, internalPath) {
    this._archive.file(pathToFile, { name: internalPath })
  }

  /**
   * @param {string} pathToDirectory — Path to directory in the filesystem.
   * @param {string} filePathPattern — File path "glob" pattern. Example: "file*.txt".
   */
  includeFilesByMatch(pathToDirectory, filePathPattern) {
    this._archive.glob(filePathPattern, { cwd: pathToDirectory })
  }

  /**
   * @param {string} pathToDirectory — Path to directory in the filesystem
   * @param {string} [internalPath] — Path inside the archive. Omitting this argument will put the contents of the directory to the root of the archive.
   */
  includeDirectory(pathToDirectory, internalPath) {
    this._archive.directory(pathToDirectory, internalPath || false);
  }

  /**
   * Starts the process of writing the archive file data.
   * @deprecated Calling this method is no longer required. It now automatically calls it when the stream starts piping. And the stream is already available through the public `.stream` property.
   */
  write() {
    // (deprecated) (legacy `9.0.0` API)
    // Return the readable `Stream` with the `.zip` archive data.
    // Instead of using this return value, just use the public `archive.stream` property.
    return this.stream
  }

  /**
   * Returns a `Promise`.
   * By calling this method, a developer opts into using a `Promise`-based API
   * rather than `Stream`-based one, i.e. no "error" events will be output
   * on the `archive.stream` after this method is called.
   *
   * This method is implemented as a "property getter" in order to stay compatible
   * with the legacy `9.0.0` API.
   * In some future major version, this "property getter" could be changed
   * into a `.promise()` instance method, just because it would look cleaner
   * in my opinion, since accessing the `Promise` alters the error reporting logic.
   *
   * @returns {Promise}
   */
  get promise() {
    // Catch any "error" that is forwarded to the `archive.stream` because the developer
    // has opted into using the `Promise` API rather than `Stream` API by accessing the `Promise`.
    // In that case, an "error" that is forwarded to the `archive.stream` from the `archiver` instance
    // should not crash the Node.js process, but instead it should simply reject the `Promise`.
    //
    // Additional, this would also catch any potential errors that might happen in the
    // `archive.stream` itself, such as the inability to write to an output `.zip` file, etc.
    //
    if (!this._promiseMode) {
      this._promiseMode = true
      // Catch and mute any "error" events that're emitted by the output stream
      // so that it doesn't crash the Node.js process due to an "Uncaught error".
      // Instead, the developer has opted in for the `Promise`-way of reporting any errors.
      this.stream.on('error', (error) => {
        // Any "error" events emitted by the output stream are by definition the errors that have
        // already been emitted by the `archiver` instance, because `archive.stream` is just a `PassThrough` stream.
      })
    }
    return this._promise
  }
}

/**
 * Creates a stream that doesn't call the `createReadableStream()` function until
 * it is read from via `.read()`, `.on('data')`, .`pipe()`, or `for await ... of`.
 * This is an alternative to now-deprecated `lazystream` package.
 * https://github.com/jpommerening/node-lazystream/pull/9/changes
 * @param {() => Stream.Readable} createReadableStream — Will be called right before somebody starts reading from the returned stream. It should return the actual ("non-lazy") stream to read data from. If this function throws then a corresponding "error" event will be emitted by the returned stream.
 * @returns {Stream.Readable}
 */
function createLazyReadableStream(createReadableStream, onStartReading) {
  return Readable.from((async function* () {
		// `yield*` operator performs a `yield` for each chunk of the readable stream.
    yield* createReadableStream()
  })(), { objectMode: false })
}
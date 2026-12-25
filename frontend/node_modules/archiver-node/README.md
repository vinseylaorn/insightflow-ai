# Archiver

Creates `.zip` or `.tar` archives using Node.js Streams (supports Node.js 18+).

[Forked](https://github.com/archiverjs/node-archiver/issues/819#issuecomment-3945988393) from version `8.0.0` of [`archiver`](https://www.npmjs.com/package/archiver) package. Changes:

* Includes TypeScript definitions
* Has CommonJS exports
* Updated old dependencies: `readdir-glob`, `is-stream`
* Removed obsolete dependencies: `lazystream`
* Minor fixes in the docs
* Additional `/zip` export with simplified API

## Install

```bash
npm install archiver-node --save
```

## API

See the [API documentation](https://www.archiverjs.com/) of the original `archiver` package.

```js
import { ZipArchive, TarArchive, JsonArchive } from 'archiver-node'

const archive = new ZipArchive()

// Catch "non-critical" errors.
archive.on("warning", (error) => {
  if (error.code === "ENOENT") {
    // It will emit a "ENOENT" warning if an appended file or directory
    // wasn't found at the specified path.
    console.warn(error)
  } else {
    throw error
  }
})

// Catch errors.
archive.on("error", (error) => {
  throw error
})

// Pipe the archive data to an output stream.
// The archive data will start being written as soon as `.finalize()` is called.
archive.pipe(fs.createWriteStream("/path/to/archive.zip"))

// Add a file from stream.
archive.append(fs.createReadStream("/path/to/file1.txt"), { name: "file1.txt" })

// Add a file from string.
archive.append("some text", { name: "file2.txt" })

// Add a file from buffer.
archive.append(Buffer.from(...);, { name: "file3.txt" })

// Add a file from disk.
archive.file("/path/to/file4.txt", { name: "file4.txt" })

// Add a directory from disk.
archive.directory("/path/to/directory", "directory")

// Add a directory from disk, putting its contents at the root of archive,
// i.e. without creating a sub-directory.
archive.directory("/path/to/directory", false)

// Add all files that match a "glob" pattern relative to a certain directory.
archive.glob("file*.txt", { cwd: "/path/to/directory" })

// Finalize the archive, i.e. nothing else will be added to it.
// It will start emitting the archive data.
//
// "close", "end" or "finish" events may start being emitted on the `archive` instance
// right after calling this method, which also translates in the corresponding events
// being emitted on the piped-to stream, so set up any required event listeners before
// calling `.finalize()`.
//
archive.finalize()
```

`ZipArchive` class constructor accepts `options` argument:

```js
new ZipArchive({
  // (optional)
  // One can pass a `zlib` object with `zlib` options such as compression level
  // as specified in Node.js docs: https://nodejs.org/api/zlib
  zlib: { level: 9 }
})
```

## Simplified API

For simplified API, consider using `archiver-node/zip` subpackage, which is just a convenience wrapper around the original `archiver` package.

```js
import ZipArchive from 'archiver-node/zip'

const archive = new ZipArchive()

// (optional)
//
// Set up any additional clean-up in case when the creation of the archive is aborted,
// such as when there's an error. Here, it could `.destroy()` any `Readable` streams
// that have been `.add()`ed, in case they aren't already `.destroyed`.
//
// `.onAbort()` should be called before `.add()`ing anything to the archive.
//
archive.onAbort(() => { ... })

// Add a file from stream.
archive.add(fs.createReadStream("/path/to/file1.txt"), "file1.txt")

// Add a file from string.
archive.add("some text", "file2.txt")

// Add a file from buffer.
archive.add(Buffer.from(...), "file3.txt")

// Add a file from disk.
archive.includeFile("/path/to/file4.txt", "file4.txt")

// Add a directory from disk.
archive.includeDirectory("/path/to/directory", "directory")

// Add a directory from disk, putting its contents at the root of archive,
// i.e. without creating a sub-directory.
archive.includeDirectory("/path/to/directory")

// Add all files that match a "glob" pattern relative to a certain directory.
archive.includeFilesByMatch("/path/to/directory", "file*.txt")

// Pipe the archive data to an output stream.
// As soon as it starts piping, the archive is considered finalized
// and no more files can be added to it.
archive.stream.pipe(fs.createWriteStream("/path/to/archive.zip"))
```

Difference from the original `archiver` API:

* Decouples the `.zip` archive output stream from the `Archive` class itself, i.e. an `Archive` class instance is no longer a mix of a `Stream` and a collection of methods for adding files to the archive.
* Removes the necessity to call `archiver.finalize()` in order for it to start emitting the archive data, because now it just automatically calls `archiver.finalize()` under the hood when you start reading from the stream. It also prevents the issue of prematurely emitting `"error"` events when a developer would prefer to just get a reference to the output stream for now, and attach any event handlers later.
* Automatically attaches an `"error"` event listener to any `Stream` that is `.add()`-ed to the archive. This way, in case of an `"error"` in any of the `.add()`ed `Stream`s, it can emit an `"error"` event on the `archiver` instance. The original `archiver` does the same thing but only when it actually gets to processing a given `.add()`ed `Stream`, and it would miss any `"error"`s that might happen when such `Stream` is still waiting in line.
* Automatically attaches an `"error"` event listener to the `archiver` instance. If an `"error"` event is emitted, it will `.abort()` the creation of the archive, emit an `"error"` event to the `archive.stream` and `.destroy()` it. A developer can also perform any additional clean-up, such as `.destroy()`ing any of the `.add()`ed `Stream`s, by attaching a custom `.onAbort(listener)`.
* Doesn't make the obscure distinction between `"warning"` and `"error"` events, and simply treats both as `"error"`.

If you'd like to use a `Promise` in order to be notified when the archive finishes being written (or fails with an error) then you can use `archive.promise` property. In that case, instead of having to set up `"end"` or `"error"` event listeners on the `archive.stream`, you simply `await` for the `archive.promise`. And no "Unhandled rejection" will crash your Node.js process in case of an error, because any errors will be transformed to the promise rejection.

```js
try {
  // As soon as you access the `.promise` property, it will switch to `Promise` mode,
  // and instead of emitting an "error" event it will just reject the `.promise`.
  await archive.promise
  // When the archive has been written, print the size of the archive (in bytes).
  console.log('Archive size', archive.size)
} catch (error) {
  console.error('Error')
  throw error
}
```

## Archive Types

Supported archive types: `.zip`, `.tar`, `.tar.gz`/`.tgz`.

A developer could implement their own archive type by extending the exported `Archiver` class.

```js
import { Archiver } from 'archiver-node'

class NewTypeOfArchive extends Archiver {
  constructor(options) {
    super(options)
    this._format = "new-type-of-archive"
    this._module = new NewTypeOfArchiveModule(options)
    this._supportsDirectory = true
    this._supportsSymlink = true
    this._modulePipe()
  }
}

// See TypeScript definition of `Module` class.
class NewTypeOfArchiveModule {
  constructor(options) { ... }
  append(source, data, callback) { ... }
  finalize() { ... }
  on() { ... }
  pipe() { ... }
  unpipe() { ... }
}
```
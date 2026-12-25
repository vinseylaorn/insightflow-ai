import type { Readable } from 'node:stream'

import type { ZipOptions } from '../index.d.js'

export default class ZipArchive {
	constructor(options?: ZipOptions);
	add(content: Readable | Buffer | string, internalPath: string): void;
	includeFile(pathToFile: string, internalPath: string): void;
	includeFilesByMatch(pathToDirectory: string, filePathPattern: string): void;
	includeDirectory(pathToDirectory: string, internalPath?: string): void;
	onAbort(listener: () => void): void;
	stream: Readable;
	promise: Promise<void>;
	size?: number;
}

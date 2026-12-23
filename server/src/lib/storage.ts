import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

export interface StorageDriver {
  put(key: string, body: Buffer | string /* path */, contentType: string): Promise<void>;
  remove(key: string): Promise<void>;
  url(key: string): string;
}

class LocalStorage implements StorageDriver {
  private abs(key: string) {
    const p = path.resolve(config.storage.uploadDir, key);
    if (!p.startsWith(config.storage.uploadDir + path.sep)) throw new Error('Invalid storage key');
    return p;
  }
  async put(key: string, body: Buffer | string) {
    const dest = this.abs(key);
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    if (typeof body === 'string') await fs.promises.copyFile(body, dest);
    else await fs.promises.writeFile(dest, body);
  }
  async remove(key: string) {
    await fs.promises.rm(this.abs(key), { force: true });
    // remove empty parent directory (e.g. images/<uuid>/)
    try {
      await fs.promises.rmdir(path.dirname(this.abs(key)));
    } catch {
      /* not empty or already gone */
    }
  }
  url(key: string) {
    return `${config.storage.publicBase}/${key}`;
  }
}

class S3Storage implements StorageDriver {
  private clientPromise?: Promise<{ client: any; cmds: any }>;
  private async c() {
    if (!this.clientPromise) {
      this.clientPromise = import('@aws-sdk/client-s3').then((m) => ({
        cmds: m,
        client: new m.S3Client({
          region: config.storage.s3.region,
          endpoint: config.storage.s3.endpoint,
          forcePathStyle: config.storage.s3.forcePathStyle,
          credentials: { accessKeyId: config.storage.s3.accessKeyId, secretAccessKey: config.storage.s3.secretAccessKey },
        }),
      }));
    }
    return this.clientPromise;
  }
  private k(key: string) {
    const p = config.storage.s3.prefix;
    return p ? `${p}/${key}` : key;
  }
  async put(key: string, body: Buffer | string, contentType: string) {
    const { client, cmds } = await this.c();
    const Body = typeof body === 'string' ? fs.createReadStream(body) : body;
    await client.send(
      new cmds.PutObjectCommand({
        Bucket: config.storage.s3.bucket,
        Key: this.k(key),
        Body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }
  async remove(key: string) {
    const { client, cmds } = await this.c();
    await client.send(new cmds.DeleteObjectCommand({ Bucket: config.storage.s3.bucket, Key: this.k(key) }));
  }
  url(key: string) {
    const base = config.storage.s3.publicBase || `${config.storage.s3.endpoint ?? ''}/${config.storage.s3.bucket}`;
    return `${base}/${this.k(key)}`;
  }
}

export const storage: StorageDriver = config.storage.driver === 's3' ? new S3Storage() : new LocalStorage();

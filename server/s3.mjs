// Minimal S3 client for Neon object storage, built on aws4fetch so it runs natively on Cloudflare Workers.
// Mirrors the small part of @aws-sdk/client-s3 the API handlers use: send(Get/Put/DeleteObjectCommand) and destroy().
import { AwsClient } from 'aws4fetch';

export class GetObjectCommand { constructor(input) { this.method = 'GET'; this.input = input; } }
export class PutObjectCommand { constructor(input) { this.method = 'PUT'; this.input = input; } }
export class DeleteObjectCommand { constructor(input) { this.method = 'DELETE'; this.input = input; } }

export class S3Client {
  constructor({ endpoint, region, credentials }) {
    this.endpoint = String(endpoint ?? '').replace(/\/+$/, '');
    this.aws = new AwsClient({ ...credentials, region: region || 'auto', service: 's3', retries: 2 });
  }

  objectUrl(bucket, key) {
    return `${this.endpoint}/${encodeURIComponent(bucket)}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }

  async send(command) {
    const { Bucket, Key, Body, ContentType } = command.input;
    const response = await this.aws.fetch(this.objectUrl(Bucket, Key), {
      method: command.method,
      ...(command.method === 'PUT' ? { body: Body, headers: { 'Content-Type': ContentType ?? 'application/octet-stream' } } : {}),
    });
    if (!response.ok && !(command.method === 'DELETE' && response.status === 404)) {
      throw new Error(`Object storage ${command.method} failed with ${response.status}`);
    }
    if (command.method !== 'GET') return {};
    return {
      ContentType: response.headers.get('content-type'),
      // Streams straight through to the visitor; transformToByteArray kept for compatibility.
      Body: Object.assign(response.body, { transformToByteArray: async () => new Uint8Array(await response.arrayBuffer()) }),
      response,
    };
  }

  destroy() {}
}

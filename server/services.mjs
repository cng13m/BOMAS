import { neon } from '@neondatabase/serverless';
import { S3Client } from './s3.mjs';

export const artworkBucket = 'assets';

export function database() {
  return neon(process.env.DATABASE_URL);
}

export function artworkStorage() {
  return new S3Client({
    endpoint: process.env.BOMAS_STORAGE_ENDPOINT ?? process.env.AWS_ENDPOINT_URL_S3,
    region: process.env.BOMAS_STORAGE_REGION ?? process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.BOMAS_STORAGE_ACCESS_KEY ?? process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.BOMAS_STORAGE_SECRET_KEY ?? process.env.AWS_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
    maxAttempts: 2,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
}

export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

export function sameOrigin(request) {
  return request.headers.get('origin') === new URL(request.url).origin;
}

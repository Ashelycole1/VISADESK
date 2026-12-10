import "server-only";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Storage } from "./uploads";

const BUCKET = "documents";
let client: S3Client | undefined;

// Credentials, endpoint and region come from the branch's AWS_* variables. Neon needs path-style addressing.
function s3(): S3Client {
  client ??= new S3Client({ forcePathStyle: true, endpoint: process.env.AWS_ENDPOINT_URL_S3, region: process.env.AWS_REGION });
  return client;
}

/** The private "documents" bucket on this branch. */
export const bucket: Storage = {
  presignPut: (key, o) =>
    getSignedUrl(s3(), new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: o.contentType, ContentLength: o.contentLength }), {
      expiresIn: o.expiresIn,
    }),
  presignGet: (key, expiresIn) => getSignedUrl(s3(), new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn }),
  async get(key) {
    try {
      const res = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
      return (await res.Body?.transformToByteArray()) ?? null;
    } catch (e) {
      if ((e as { name?: string }).name === "NoSuchKey") return null;
      throw e;
    }
  },
  async delete(key) {
    await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
  },
};

// Draws the crest on navy at the sizes the install manifest and email sender profiles need.
import sharp from "sharp";
const NAVY = { r: 33, g: 55, b: 105, alpha: 1 };
async function make(size, crestShare, out) {
  const w = Math.round(size * crestShare);
  const crest = await sharp("public/brand/cuu-crest.svg", { density: 600 }).resize({ width: w }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: NAVY } })
    .composite([{ input: crest, gravity: "center" }])
    .png()
    .toFile(out);
}
await make(192, 0.78, "public/icons/icon-192.png");
await make(512, 0.78, "public/icons/icon-512.png");
await make(512, 0.6, "public/icons/maskable-512.png"); // inside the maskable safe zone
await make(1024, 0.7, "public/brand/sender-avatar.png"); // profile picture for the sending mailbox
console.log("icons written");

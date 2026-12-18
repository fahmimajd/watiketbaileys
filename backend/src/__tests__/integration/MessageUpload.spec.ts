import { existsSync, readFileSync, readdirSync, unlinkSync } from "fs";
import { randomBytes } from "crypto";
import { join } from "path";
import request from "supertest";
import app from "../../app";
import express from "express";
import multer from "multer";
import uploadConfig from "../../config/upload";
import sequelize from "../../database";
import User from "../../models/User";

const suffix = `.orphan-${randomBytes(8).toString("hex")}`;
const uploadedPaths = (): string[] => readdirSync(uploadConfig.directory)
  .filter(name => name.endsWith(suffix))
  .map(name => join(uploadConfig.directory, name));

afterAll(async () => {
  for (const path of uploadedPaths()) if (existsSync(path)) unlinkSync(path);
  await sequelize.close();
});

test("missing ticket rejects a photo without retaining the uploaded file", async () => {
  expect(process.env.DB_NAME).toMatch(/^lawets1_[a-f0-9]{20}$/);
  expect(process.env.DB_USER).toBe(process.env.DB_NAME);
  expect(process.env.DB_HOST).toBe("127.0.0.1");
  expect(Number(process.env.DB_PORT)).toBe(13306);
  const actor = await User.create({ name: "Synthetic upload", email: `${suffix}@fixture.invalid`, password: "fixture-only" });
  try {
    const login = await request(app).post("/auth/login").send({ email: actor.email, password: "fixture-only" });
    expect(login.status).toBe(200);
    const { token } = login.body;
    const response = await request(app)
      .post("/messages/999999999")
      .set("Authorization", `Bearer ${token}`)
      .attach("medias", Buffer.from("photo-fixture"), { filename: `fixture${suffix}`, contentType: "image/png" });

    expect(response.status).toBe(404);
    expect(uploadedPaths()).toEqual([]);
  } finally {
    await actor.destroy();
  }
});

test("two Excel uploads with the same timestamp preserve each file's bytes", async () => {
  const timestamp = 10000000000000 + randomBytes(5).readUIntBE(0, 5);
  const uploaded: Express.Multer.File[] = [];
  const app = express();
  app.post("/probe", multer(uploadConfig).array("medias"), (req, res) => {
    uploaded.push(...req.files as Express.Multer.File[]);
    res.sendStatus(200);
  });
  const clock = jest.spyOn(Date.prototype, "getTime").mockReturnValue(timestamp);

  try {
    const response = await request(app)
      .post("/probe")
      .attach("medias", Buffer.from("first Excel"), { filename: "first.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      .attach("medias", Buffer.from("second Excel"), { filename: "second.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

    expect(response.status).toBe(200);
    expect(uploaded).toHaveLength(2);
    expect(uploaded[0].path).not.toBe(uploaded[1].path);
    expect(readFileSync(uploaded[0].path, "utf8")).toBe("first Excel");
    expect(readFileSync(uploaded[1].path, "utf8")).toBe("second Excel");
  } finally {
    clock.mockRestore();
    for (const media of uploaded) if (existsSync(media.path)) unlinkSync(media.path);
  }
});

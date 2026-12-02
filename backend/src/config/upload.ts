import path from "path";
import { randomBytes } from "crypto";
import multer from "multer";

const publicFolder = path.resolve(__dirname, "..", "..", "public");
export default {
  directory: publicFolder,

  storage: multer.diskStorage({
    destination: publicFolder,
    filename(req, file, cb) {
      const fileName = `${new Date().getTime()}-${randomBytes(8).toString("hex")}${path.extname(file.originalname)}`;

      return cb(null, fileName);
    }
  })
};

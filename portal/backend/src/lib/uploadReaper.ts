// N-03: upload temp-file reaping, shared by every multipart route.
//
// multer writes to os.tmpdir()/cah-uploads before any route validation runs,
// and only saveToCaseDir() unlinks the temp copy. A request that multer accepts
// but the handler then rejects (4xx) — or a file field the handler never
// consumed — leaves up to 15 × 200 MB behind per attempt. Multer's OWN error
// paths (size cap, file filter) unlink what it stored, so the gap is exactly
// the post-multer-rejection path.
//
// Register once per upload request, before multer runs: whatever is still at a
// temp path when the response finishes gets removed. Files already moved into
// storage were unlinked by saveToCaseDir, so those removals are no-ops.
import fs from "node:fs";
import type { Request } from "express";

type ReapableResponse = { on: (event: "finish", cb: () => void) => unknown };

export function reapUploadsOnResponseEnd(req: Request, res: ReapableResponse): void {
  res.on("finish", () => {
    const files = (req as Request & { files?: Express.Multer.File[] }).files;
    for (const f of files ?? []) {
      if (f?.path) fs.rm(f.path, { force: true }, () => {});
    }
  });
}

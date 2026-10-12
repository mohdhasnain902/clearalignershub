// Response envelope parity (recon CASESPORTAL-APP §5.1): every response is
// { message: string, data: any, status: number }. `status` mirrors the HTTP code.
import type { Response, NextFunction, Request, RequestHandler } from "express";

export function ok(res: Response, data: unknown, message = "OK", httpStatus = 200) {
  return res.status(httpStatus).json({ message, data, status: httpStatus });
}

export function fail(res: Response, httpStatus: number, message: string) {
  return res.status(httpStatus).json({ message, data: null, status: httpStatus });
}

// Wrap async handlers so thrown errors become a 500 envelope, never an unhandled rejection.
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

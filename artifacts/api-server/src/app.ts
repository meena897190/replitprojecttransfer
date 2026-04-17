import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

app.use((err: Error & { status?: number }, req: Request, res: Response, _next: NextFunction) => {
  req.log?.error({ err }, "Request failed");
  const isInvalidUuid = err.message?.includes("invalid input syntax for type uuid");
  res.status(err.status ?? 500).json({
    success: false,
    message: isInvalidUuid ? "Please select a valid item from the list" : err.message || "Something went wrong",
  });
});

export default app;

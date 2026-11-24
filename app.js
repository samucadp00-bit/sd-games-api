import createError from "http-errors";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import logger from "morgan";

import cors from "cors";

import indexRouter from "./routes/index.js";
import { usersRouter } from "./routes/users.js";

import produtosRouter from './routes/produtos.js';
import { versionMiddleware } from './utils/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// view engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "jade");

app.use(versionMiddleware);
app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));
app.get("/firebase-sdk/firebase-app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "node_modules/firebase/firebase-app-compat.js"));
});
app.get("/firebase-sdk/firebase-auth.js", (req, res) => {
  res.sendFile(path.join(__dirname, "node_modules/firebase/firebase-auth-compat.js"));
});

//alterado para habilitar e permitir CORS com options em todas as rotas

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || false,
    credentials: true,
  }),
);
app.options(
  "*",
  cors({
    origin: process.env.FRONTEND_ORIGIN || false,
    credentials: true,
  }),
);

app.use("/", indexRouter);
app.use("/users", usersRouter);
app.use("/produtos", produtosRouter);

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get("env") === "development" ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render("error");
});

export default app;


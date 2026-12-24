import "reflect-metadata";
import {
  Controller,
  Get,
  Post,
  Delete,
  Req,
  Body,
  Param,
  UploadedFile,
  UseInterceptors,
  Module,
  HttpException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FileInterceptor } from "@nestjs/platform-express";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "crypto";
import express from "express";
import jwt from "jsonwebtoken";
const secret = process.env.JWT_SECRET || randomBytes(36).toString("hex");
const ai = process.env.AI_URL || "http://127.0.0.1:8000";
const pg = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;
const local = pg ? null : new DatabaseSync("research.db");
async function sql(query: string, ...args: any[]): Promise<any[]> {
  let n = 0;
  if (pg)
    return (
      await pg.query(
        query.replace(/\?/g, () => "$" + ++n),
        args,
      )
    ).rows;
  return local!.prepare(query).all(...args);
}
function fail(message: string, status = 400): never {
  throw new HttpException(message, status);
}
function user(req: any) {
  try {
    return jwt.verify(req.headers.authorization?.slice(7), secret)
      .sub as string;
  } catch {
    return fail("Please sign in again.", 401);
  }
}
async function service(path: string, body?: any) {
  const res = await fetch(
    ai + path,
    body
      ? {
          method: "POST",
          body,
          headers:
            typeof body === "string"
              ? { "Content-Type": "application/json" }
              : {},
          signal: AbortSignal.timeout(120000),
        }
      : {},
  );
  const data: any = await res.json();
  if (!res.ok) fail(data.detail || "Processing failed", res.status);
  return data;
}
@Controller("api")
class Api {
  @Get("health") health() {
    return service("/health");
  }
  @Post("session") async auth(@Body() b: any) {
    const email = String(b.email).trim().toLowerCase();
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof b.password !== "string" ||
      b.password.length < 8
    )
      fail("Enter an email and at least 8 password characters.");
    if (b.register) {
      const salt = randomBytes(16).toString("hex");
      const hash = scryptSync(b.password, salt, 64).toString("hex");
      if (
        !(
          await sql(
            "INSERT INTO users VALUES(?,?,?) ON CONFLICT DO NOTHING RETURNING email",
            email,
            salt,
            hash,
          )
        ).length
      )
        fail("Email already registered.");
    } else {
      const [row] = await sql("SELECT * FROM users WHERE email=?", email);
      if (
        !row ||
        !timingSafeEqual(
          Buffer.from(row.hash, "hex"),
          scryptSync(b.password, row.salt, 64),
        )
      )
        fail("Invalid login.", 401);
    }
    return {
      email,
      token: jwt.sign({ sub: email }, secret, { expiresIn: "12h" }),
    };
  }
  @Get("papers") list(@Req() r: any) {
    return sql(
      "SELECT id,name,pages FROM papers WHERE owner=? ORDER BY created DESC",
      user(r),
    );
  }
  @Post("papers")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 10485760 } }))
  async upload(@Req() r: any, @UploadedFile() f: any) {
    const email = user(r);
    if (!f) fail("Choose a PDF.");
    const form = new FormData();
    form.append("file", new Blob([f.buffer]), "paper.pdf");
    const data = await service("/extract", form);
    const id = randomUUID();
    await sql(
      "INSERT INTO papers VALUES(?,?,?,?,?,?)",
      id,
      email,
      f.originalname,
      data.pages,
      JSON.stringify(data.chunks),
      Date.now(),
    );
    return { id };
  }
  @Delete("papers/:id") async remove(@Req() r: any, @Param("id") id: string) {
    const email = user(r);
    await sql("DELETE FROM papers WHERE owner=? AND id=?", email, id);
    await sql(
      "DELETE FROM chats WHERE owner=? AND payload LIKE ?",
      email,
      "%" + id + "%",
    );
    return { ok: true };
  }
  @Get("history") async history(@Req() r: any) {
    return (
      await sql(
        "SELECT payload FROM chats WHERE owner=? ORDER BY created DESC LIMIT 50",
        user(r),
      )
    ).map((x) => JSON.parse(x.payload));
  }
  @Post("ask") async ask(@Req() r: any, @Body() b: any) {
    const email = user(r);
    if (
      !Array.isArray(b.ids) ||
      !b.ids.length ||
      b.ids.length > 5 ||
      !b.ids.every((x: any) => typeof x === "string") ||
      !["Ask", "Summary", "Compare", "Gaps"].includes(b.mode) ||
      typeof b.query !== "string" ||
      b.query.length > 1500
    )
      fail("Select 1–5 papers and enter a valid request.");
    const docs = await sql(
      "SELECT id,name,chunks FROM papers WHERE owner=? AND id IN (" +
        b.ids.map(() => "?").join(",") +
        ")",
      email,
      ...b.ids,
    );
    if (docs.length !== b.ids.length) fail("Paper unavailable.", 404);
    const result = await service(
      "/ask",
      JSON.stringify({
        docs: docs.map((d) => ({ ...d, chunks: JSON.parse(d.chunks) })),
        query: b.query,
        mode: b.mode,
      }),
    );
    const entry = {
      ...result,
      ids: b.ids,
      mode: b.mode,
      query: b.query,
      id: randomUUID(),
    };
    await sql(
      "INSERT INTO chats VALUES(?,?,?,?)",
      entry.id,
      email,
      JSON.stringify(entry),
      Date.now(),
    );
    return entry;
  }
}
@Module({ controllers: [Api] })
class App {}
async function run() {
  for (const schema of [
    "users(email text primary key,salt text,hash text)",
    "papers(id text primary key,owner text,name text,pages integer,chunks text,created bigint)",
    "chats(id text primary key,owner text,payload text,created bigint)",
  ])
    await sql("CREATE TABLE IF NOT EXISTS " + schema);
  const app = await NestFactory.create(App);
  app.use(express.static("frontend/dist"));
  await app.listen(3000, process.env.HOST || "127.0.0.1");
}
run();

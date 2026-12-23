// The ONE database client for the whole app. Every other file imports `prisma` from here,
// so the app opens one connection pool instead of one per file.

// PrismaClient = the typed methods generated from schema.prisma (prisma.supplier.create, ...).
// ".js" even though the file is client.ts: the nodenext rule from Day 3 (write the name of the OUTPUT file).
import { PrismaClient } from "./generated/prisma/client.js";

// PrismaPg = the adapter that hands Prisma's SQL to the `pg` driver (Prisma 7 has no built-in connector).
import { PrismaPg } from "@prisma/adapter-pg";

// Read the database address from the environment, never from code (constitution principle 1: secrets out of code).
//Log in a app_user(cannot pass RLS policies), NOT as admin(superuser can pass RLS policies)
const connectionString = process.env.APP_DATABASE_URL;
// Fail fast with a clear message if .env wasn't loaded, instead of a confusing connection error later.
if (!connectionString) {
  throw new Error(
    "APP_DATABASE_URL is not set. Load the root .env before importing the db client.",
  );
}

// The adapter creates the connection pool from the URL (user, password, host, port, database name).
const adapter = new PrismaPg({ connectionString });

// Created once: Node runs a module only on its first import, so every importer shares this one instance.
export const prisma = new PrismaClient({ adapter });

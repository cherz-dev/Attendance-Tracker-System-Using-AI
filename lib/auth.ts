import { cookies } from "next/headers";
import {createHmac,timingSafeEqual} from "node:crypto";
import bcrypt from "bcryptjs";
import { query } from "./db";

export type Role = "admin" | "teacher" | "rep" | "student";

export type User = {
  id: number;
  email: string;
  name: string;
  role: Role;
  roll_no: string | null;
};

const COOKIE = "hallmark_session";
function sign(value:string){const secret=process.env.SESSION_SECRET || process.env.DATABASE_URL; if(!secret)throw new Error("Session secret missing");return createHmac("sha256",secret).update(value).digest("hex");}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: number) {
  const jar = await cookies();
  const value=`${userId}.${Date.now()+14*86400000}`;
  jar.set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (!id) return null;
  const [uid,expiry,signature]=id.split(".");
  if(!/^\d+$/.test(uid||"")||!/^\d+$/.test(expiry||"")||Number(expiry)<Date.now()||!signature||! /^[a-f0-9]{64}$/.test(signature))return null;
  if(!timingSafeEqual(Buffer.from(signature),Buffer.from(sign(`${uid}.${expiry}`))))return null;
  const rows = await query<User>(
    `select id, email, name, role, roll_no from users where id = $1`,
    [Number(uid)],
  );
  return rows[0] ?? null;
}

export async function requireUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  if (roles && !roles.includes(user.role)) throw new Error("Not allowed");
  return user;
}

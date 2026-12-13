import { cookies } from "next/headers";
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

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: number) {
  const jar = await cookies();
  jar.set(COOKIE, String(userId), {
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
  const rows = await query<User>(
    `select id, email, name, role, roll_no from users where id = $1`,
    [Number(id)],
  );
  return rows[0] ?? null;
}

export async function requireUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  if (roles && !roles.includes(user.role)) throw new Error("Not allowed");
  return user;
}

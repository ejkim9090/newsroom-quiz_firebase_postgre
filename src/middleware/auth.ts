import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser, isAdminEmail } from '../db/users.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  nickname: string | null;
  team: number | null;
  isAdmin: boolean;
  hideRanking: boolean;
  photoUrl: string | null;
  lastAttendanceDate: string | null;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '로그인이 필요합니다.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: '인증 토큰이 비어 있습니다.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      return res.status(401).json({ error: '이메일 정보가 포함된 Google 계정으로 로그인해 주세요.' });
    }
    const dbUser = await getOrCreateUser(decoded.uid, decoded.email, decoded.picture ?? null);
    req.firebaseUser = decoded;
    req.dbUser = {
      ...dbUser,
      isAdmin: isAdminEmail(decoded.email),
    };
    return next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: '로그인 인증이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.' });
  }
};

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return next();
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.email) {
      const dbUser = await getOrCreateUser(decoded.uid, decoded.email, decoded.picture ?? null);
      req.firebaseUser = decoded;
      req.dbUser = {
        ...dbUser,
        isAdmin: isAdminEmail(decoded.email),
      };
    }
  } catch {
    // Ignore invalid optional token and treat as unauthenticated
  }
  return next();
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.dbUser || !isAdminEmail(req.dbUser.email)) {
    return res.status(403).json({ error: '관리자(편집국장) 권한이 필요합니다.' });
  }
  return next();
};

export const requireOnboarded = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: '로그인이 필요합니다.' });
  }
  if (!req.dbUser.nickname || !req.dbUser.team) {
    return res.status(400).json({ error: '먼저 닉네임과 소속 팀(1~5조)을 설정해 주세요.' });
  }
  return next();
};

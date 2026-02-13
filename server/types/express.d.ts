import 'express-session';

declare module 'express-session' {
  interface SessionData {
    adminId?: number;
  }
}

export interface AppUser {
  id: number;
  email: string | null;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: {
        id: number;
        email: string;
        role: string;
        permissions: string[];
      };
      user?: AppUser;
      isAuthenticated?(): boolean;
    }
  }
}

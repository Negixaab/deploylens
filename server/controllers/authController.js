import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { registerSchema, loginSchema } from '../validators/authValidator.js';
import { COOKIE_NAME, getCookieOptions, signAuthToken } from '../middleware/auth.js';

export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid registration data.',
        details: parsed.error.issues,
      },
    });
  }

  const { name, email, password } = parsed.data;
  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({
      success: false,
      error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });

  const token = signAuthToken(user._id);
  res.cookie(COOKIE_NAME, token, getCookieOptions());

  res.status(201).json({
    success: true,
    data: {
      user: { id: user._id, name: user.name, email: user.email },
    },
  });
}

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid login credentials.',
      },
    });
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({ email }).select('+passwordHash');
  const isValid = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!isValid) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
    });
  }

  const token = signAuthToken(user._id);
  res.cookie(COOKIE_NAME, token, getCookieOptions());

  res.status(200).json({
    success: true,
    data: {
      user: { id: user._id, name: user.name, email: user.email },
    },
  });
}

export function logout(req, res) {
  const opts = getCookieOptions();
  res.clearCookie(COOKIE_NAME, { httpOnly: opts.httpOnly, sameSite: opts.sameSite, secure: opts.secure, path: '/' });
  res.status(200).json({ success: true, data: { message: 'Logged out.' } });
}

export function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: { id: req.user._id, name: req.user.name, email: req.user.email },
    },
  });
}

import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../index.js';
import { authMiddleware, adminMiddleware, AuthRequest } from '../utils/auth.js';
import nodemailer from 'nodemailer';

const router = Router();

// Configured transporter (lazy init)
let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER || 'itxxfariha@gmail.com',
        pass: process.env.EMAIL_PASS || '', // App password, not regular password
      },
    });
  }
  return transporter;
}

// Get all users — admin only
router.get('/users', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true, _count: { select: { cases: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(users);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Invite a new user (admin only) — creates user + sends email
router.post('/invite', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { email, name, role, sendEmail } = req.body;

    if (!email || !name || !role) {
      return res.status(400).json({ error: 'email, name, and role are required' });
    }

    if (!['admin', 'doctor', 'patient'].includes(role)) {
      return res.status(400).json({ error: 'role must be admin, doctor, or patient' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Generate a temp password
    const tempPassword = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);

    const passwordHash = await bcrypt.hash(tempPassword, 12);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role,
        invitedBy: req.user!.id,
        isActive: true,
      },
    });

    // Send invite email if requested
    if (sendEmail !== false) {
      try {
        const emailTransporter = getTransporter();
        await emailTransporter.sendMail({
          from: process.env.EMAIL_USER || 'itxxfariha@gmail.com',
          to: email,
          subject: `Welcome to ClearAlignersHub — Your Account is Ready`,
          html: `
            <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #0a0f1a; color: #fff;">
              <h2 style="color: #00C8FF;">ClearAlignersHub</h2>
              <p>Hi ${name},</p>
              <p>Your account has been created by the administrator.</p>
              <table style="background: #1a1f2e; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <tr><td>Email:</td><td>${email}</td></tr>
                <tr><td>Password:</td><td style="font-family: monospace;">${tempPassword}</td></tr>
                <tr><td>Role:</td><td>${role}</td></tr>
              </table>
              <p>Please log in and change your password immediately.</p>
              <p><a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/login" style="display: inline-block; background: #00C8FF; color: #000; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: 600;">Go to Login</a></p>
              <p style="color: #666; font-size: 12px; margin-top: 30px;">If you did not request this account, please ignore this email.</p>
            </div>
          `,
        });
      } catch (emailError) {
        console.error('Email send error:', emailError);
        // Don't fail the request if email fails
      }
    }

    res.status(201).json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      tempPassword: process.env.NODE_ENV === 'production' ? undefined : tempPassword, // Don't send in production
    });
  } catch (error) {
    console.error('Invite error:', error);
    res.status(500).json({ error: 'Failed to invite user' });
  }
});

// Change user role — admin only
router.patch('/users/:id/role', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { role } = req.body;

    if (!['admin', 'doctor', 'patient'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
      select: { id: true, email: true, name: true, role: true },
    });

    res.json(user);
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ error: 'Failed to update role' });
  }
});

// Toggle user active status — admin only
router.patch('/users/:id/status', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { isActive } = req.body;
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });
    res.json(user);
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// Get dashboard stats — admin only
router.get('/stats', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [totalUsers, totalCases, pendingCases, inProgressCases, completedCases] = await Promise.all([
      prisma.user.count(),
      prisma.case.count(),
      prisma.case.count({ where: { status: 'pending' } }),
      prisma.case.count({ where: { status: 'in_progress' } }),
      prisma.case.count({ where: { status: 'completed' } }),
    ]);

    res.json({
      totalUsers,
      totalCases,
      pendingCases,
      inProgressCases,
      completedCases,
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

export default router;

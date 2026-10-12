import { Router, Response } from 'express';
import { prisma } from '../index.js';
import { authMiddleware, adminMiddleware, AuthRequest } from '../utils/auth.js';
import { z } from 'zod';

const router = Router();

const createCaseSchema = z.object({
  caseName: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  patientName: z.string().max(100).optional(),
  patientAge: z.number().int().positive().optional(),
  patientNotes: z.string().max(2000).optional(),
});

// Get cases — admin sees all, user sees own
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { status, search, page = '1', limit = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const limitNum = parseInt(limit as string) || 20;
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (req.user!.role !== 'admin') {
      where.createdBy = req.user!.id;
    }

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { caseName: { contains: search as string, mode: 'insensitive' } },
        { patientName: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const [cases, total] = await Promise.all([
      prisma.case.findMany({
        where,
        include: {
          createdByUser: { select: { id: true, name: true, email: true } },
          files: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.case.count({ where }),
    ]);

    res.json({
      cases,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('Get cases error:', error);
    res.status(500).json({ error: 'Failed to fetch cases' });
  }
});

// Create case
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createCaseSchema.parse(req.body);

    const caseObj = await prisma.case.create({
      data: {
        caseName: parsed.caseName,
        description: parsed.description,
        patientName: parsed.patientName,
        patientAge: parsed.patientAge,
        patientNotes: parsed.patientNotes,
        createdBy: req.user!.id,
        status: 'pending',
      },
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        files: true,
      },
    });

    res.status(201).json(caseObj);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Create case error:', error);
    res.status(500).json({ error: 'Failed to create case' });
  }
});

// Get single case
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const caseObj = await prisma.case.findUnique({
      where: { id: req.params.id },
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        files: {
          include: { uploadedByUser: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!caseObj) {
      return res.status(404).json({ error: 'Case not found' });
    }

    // Non-admin can only see their own cases
    if (req.user!.role !== 'admin' && caseObj.createdBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(caseObj);
  } catch (error) {
    console.error('Get case error:', error);
    res.status(500).json({ error: 'Failed to fetch case' });
  }
});

// Update case (status, notes)
router.patch('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { status, notes, caseName, description, patientName, patientAge, patientNotes } = req.body;

    const existing = await prisma.case.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Case not found' });
    }

    // Non-admin can only update their own case, minus status
    if (req.user!.role !== 'admin' && existing.createdBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updateData: any = {};
    if (req.user!.role === 'admin') {
      if (status !== undefined) updateData.status = status;
      if (notes !== undefined) updateData.notes = notes;
    }
    if (caseName !== undefined) updateData.caseName = caseName;
    if (description !== undefined) updateData.description = description;
    if (patientName !== undefined) updateData.patientName = patientName;
    if (patientAge !== undefined) updateData.patientAge = patientAge;
    if (patientNotes !== undefined) updateData.patientNotes = patientNotes;

    const updated = await prisma.case.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        files: true,
      },
    });

    res.json(updated);
  } catch (error) {
    console.error('Update case error:', error);
    res.status(500).json({ error: 'Failed to update case' });
  }
});

// Delete case — admin only
router.delete('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.case.delete({ where: { id: req.params.id } });
    res.json({ message: 'Case deleted' });
  } catch (error) {
    console.error('Delete case error:', error);
    res.status(500).json({ error: 'Failed to delete case' });
  }
});

export default router;

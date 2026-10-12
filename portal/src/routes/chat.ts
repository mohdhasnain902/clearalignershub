import { Router, Response } from 'express';
import { prisma } from '../index.js';
import { authMiddleware, AuthRequest } from '../utils/auth.js';

const router = Router();

// Get conversations for a case (admin + case creator can see)
router.get('/conversations', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { caseId } = req.query;
    if (!caseId) return res.status(400).json({ error: 'caseId required' });

    const caseObj = await prisma.case.findUnique({ where: { id: caseId as string } });
    if (!caseObj) return res.status(404).json({ error: 'Case not found' });

    // Only admin or case creator can access
    if (req.user!.role !== 'admin' && caseObj.createdBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const conversations = await prisma.conversation.findMany({
      where: { caseId: caseId as string },
      include: {
        participants: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        messages: {
          include: { sender: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json(conversations.map((c) => ({
      id: c.id,
      caseId: c.caseId,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      participants: c.participants.map((p) => p.user),
      _count: c._count,
    })));
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// Get or create a conversation for a case
router.post('/conversations', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { caseId } = req.body;
    if (!caseId) return res.status(400).json({ error: 'caseId required' });

    const caseObj = await prisma.case.findUnique({ where: { id: caseId } });
    if (!caseObj) return res.status(404).json({ error: 'Case not found' });

    // Only admin or case creator can start a conversation
    if (req.user!.role !== 'admin' && caseObj.createdBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Check if conversation already exists
    let conversation = await prisma.conversation.findFirst({
      where: { caseId, participants: { some: { userId: req.user!.id } } },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          caseId,
          participants: {
            create: { userId: req.user!.id },
          },
        },
        include: {
          participants: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      });
    }

    res.json(conversation);
  } catch (error) {
    console.error('Start conversation error:', error);
    res.status(500).json({ error: 'Failed to create conversation' });
  }
});

// Get messages for a conversation
router.get('/conversations/:conversationId/messages', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { case: true, participants: true },
    });

    if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

    // Access check
    if (req.user!.role !== 'admin' && req.user!.role !== 'doctor' && conversation.case.createdBy !== req.user!.id) {
      const isParticipant = conversation.participants.some((p) => p.userId === req.user!.id);
      if (!isParticipant) return res.status(403).json({ error: 'Access denied' });
    }

    const messages = await prisma.message.findMany({
      where: { conversationId },
      include: { sender: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });

    res.json(messages);
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Send a message
router.post('/conversations/:conversationId/messages', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) return res.status(400).json({ error: 'Message content required' });

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { case: true, participants: true },
    });

    if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

    // Access check
    if (req.user!.role !== 'admin' && req.user!.role !== 'doctor' && conversation.case.createdBy !== req.user!.id) {
      const isParticipant = conversation.participants.some((p) => p.userId === req.user!.id);
      if (!isParticipant) return res.status(403).json({ error: 'Access denied' });
    }

    const message = await prisma.message.create({
      data: {
        conversationId,
        senderId: req.user!.id,
        content: content.trim(),
      },
      include: { sender: { select: { id: true, name: true, email: true } } },
    });

    // Update conversation timestamp
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    res.status(201).json(message);
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

export default router;

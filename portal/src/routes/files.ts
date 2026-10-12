import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import { prisma } from '../index.js';
import { authMiddleware, adminMiddleware, AuthRequest } from '../utils/auth.js';

const router = Router();

// Configure multer storage
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    // Files stored at: storage/cases/{caseId}/uploads/ or results/
    cb(null, path.join(process.cwd(), 'storage', 'cases'));
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB max
  fileFilter: (_req, file, cb) => {
    // Accept any file type
    cb(null, true);
  },
});

// Upload file to a case
router.post('/upload', authMiddleware, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { caseId, fileType, description } = req.body;

    if (!caseId || !req.file) {
      return res.status(400).json({ error: 'caseId and file are required' });
    }

    // Verify case exists and user has access
    const caseObj = await prisma.case.findUnique({ where: { id: caseId } });
    if (!caseObj) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Case not found' });
    }

    // Non-admin can only upload to their own cases
    if (req.user!.role !== 'admin' && caseObj.createdBy !== req.user!.id) {
      fs.unlinkSync(req.file.path);
      return res.status(403).json({ error: 'Access denied' });
    }

    // Organize by case folder: storage/cases/{caseId}/uploads or results/
    const subfolder = fileType === 'design' ? 'results' : 'uploads';
    const caseDir = path.join(process.cwd(), 'storage', 'cases', caseId, subfolder);

    if (!fs.existsSync(caseDir)) {
      fs.mkdirSync(caseDir, { recursive: true });
    }

    // Move file to case directory
    const ext = path.extname(req.file.originalname);
    const newFilename = `${uuidv4()}${ext}`;
    const newPath = path.join(caseDir, newFilename);

    fs.renameSync(req.file.path, newPath);

    // Relative path for storage
    const relativePath = path.join(caseId, subfolder, newFilename).replace(/\\/g, '/');

    const fileRecord = await prisma.caseFile.create({
      data: {
        caseId,
        uploadedBy: req.user!.id,
        filePath: relativePath,
        fileName: req.file.originalname,
        fileMime: req.file.mimetype,
        fileSize: req.file.size,
        fileType: fileType || 'other',
        description: description || undefined,
      },
      include: {
        uploadedByUser: { select: { id: true, name: true, email: true } },
      },
    });

    res.status(201).json(fileRecord);
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// Get files for a case
router.get('/case/:caseId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { caseId } = req.params;

    const caseObj = await prisma.case.findUnique({ where: { id: caseId } });
    if (!caseObj) {
      return res.status(404).json({ error: 'Case not found' });
    }

    if (req.user!.role !== 'admin' && caseObj.createdBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const files = await prisma.caseFile.findMany({
      where: { caseId },
      include: { uploadedByUser: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json(files);
  } catch (error) {
    console.error('Get files error:', error);
    res.status(500).json({ error: 'Failed to fetch files' });
  }
});

// Download a file
router.get('/:id/download', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const fileRecord = await prisma.caseFile.findUnique({
      where: { id: req.params.id },
      include: { case: true },
    });

    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Check access
    if (req.user!.role !== 'admin' && fileRecord.case.createdBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fullPath = path.join(process.cwd(), 'storage', 'cases', fileRecord.filePath);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    res.download(fullPath, fileRecord.fileName);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Failed to download file' });
  }
});

// Delete a file — admin or uploader
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const fileRecord = await prisma.caseFile.findUnique({
      where: { id: req.params.id },
      include: { case: true },
    });

    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Only admin or the person who uploaded it can delete
    if (req.user!.role !== 'admin' && fileRecord.uploadedBy !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Delete from disk
    const fullPath = path.join(process.cwd(), 'storage', 'cases', fileRecord.filePath);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }

    await prisma.caseFile.delete({ where: { id: req.params.id } });
    res.json({ message: 'File deleted' });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

export default router;

import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Release from '../models/Release.js';
import { projectCreateSchema, projectUpdateSchema } from '../validators/projectValidator.js';

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export async function listProjects(req, res) {
  const projects = await Project.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
  res.status(200).json({ success: true, data: { projects } });
}

export async function createProject(req, res) {
  const parsed = projectCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid project data.',
        details: parsed.error.issues,
      },
    });
  }

  const project = await Project.create({ ...parsed.data, owner: req.user._id });
  res.status(201).json({ success: true, data: { project } });
}

export async function getProject(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  const project = await Project.findOne({ _id: req.params.id, owner: req.user._id }).lean();
  if (!project) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  const releases = await Release.find({ project: project._id, owner: req.user._id })
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, data: { project, releases } });
}

export async function updateProject(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  const parsed = projectUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid project update data.',
      },
    });
  }

  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    parsed.data,
    { new: true, runValidators: true }
  );

  if (!project) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  res.status(200).json({ success: true, data: { project } });
}

export async function deleteProject(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  const project = await Project.findOne({ _id: req.params.id, owner: req.user._id });
  if (!project) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  const attachedCount = await Release.countDocuments({ project: project._id, owner: req.user._id });
  if (attachedCount > 0) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'PROJECT_HAS_RELEASES',
        message: `Cannot delete project with ${attachedCount} attached release(s). Delete its releases first.`,
      },
    });
  }

  await project.deleteOne();
  res.status(200).json({ success: true, data: { message: 'Project deleted.' } });
}

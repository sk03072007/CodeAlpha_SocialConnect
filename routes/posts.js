const express = require('express');
const auth = require('../middleware/auth');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const User = require('../models/User');
const formatPosts = require('../utils/formatPosts');

const router = express.Router();

// GET /api/posts?scope=following|all
router.get('/', auth, async (req, res) => {
  try {
    let filter = {};
    if (req.query.scope === 'following') {
      const me = await User.findById(req.userId).select('following');
      filter = { user: { $in: [...me.following, req.userId] } };
    }
    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('user', 'username')
      .lean();
    res.json(await formatPosts(posts, req.userId));
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts
router.post('/', auth, async (req, res) => {
  try {
    const text = (req.body.text || '').trim();
    if (!text) return res.status(400).json({ message: 'Post cannot be empty' });
    const post = await Post.create({ user: req.userId, text });
    const full = await Post.findById(post._id).populate('user', 'username').lean();
    const [formatted] = await formatPosts([full], req.userId);
    res.status(201).json(formatted);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/posts/:id  (owner only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (String(post.user) !== req.userId)
      return res.status(403).json({ message: 'Not allowed' });
    await Comment.deleteMany({ post: post._id });
    await post.deleteOne();
    res.json({ message: 'Deleted' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts/:id/like  (toggle)
router.post('/:id/like', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    const i = post.likes.findIndex((l) => String(l) === req.userId);
    if (i > -1) post.likes.splice(i, 1);
    else post.likes.push(req.userId);
    await post.save();
    res.json({ likes: post.likes.length, likedByMe: i === -1 });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/posts/:id/comments
router.get('/:id/comments', auth, async (req, res) => {
  try {
    const comments = await Comment.find({ post: req.params.id })
      .sort({ createdAt: 1 })
      .populate('user', 'username')
      .lean();
    res.json(comments);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts/:id/comments
router.post('/:id/comments', auth, async (req, res) => {
  try {
    const text = (req.body.text || '').trim();
    if (!text) return res.status(400).json({ message: 'Comment cannot be empty' });
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    const c = await Comment.create({ post: post._id, user: req.userId, text });
    const full = await Comment.findById(c._id).populate('user', 'username').lean();
    res.status(201).json(full);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

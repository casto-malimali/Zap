const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Path to JSON data store
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'posts.json');

// Ensure data directory and file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf-8');
}

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to read posts
function readPosts() {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading posts from JSON file:', error);
    return [];
  }
}

// Helper to write posts
function writePosts(posts) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(posts, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('Error writing posts to JSON file:', error);
    return false;
  }
}

// Helper to calculate reading time
function calculateReadTime(content) {
  const wordsPerMinute = 200;
  const wordCount = content.trim().split(/\s+/).length;
  const time = Math.ceil(wordCount / wordsPerMinute);
  return `${time} min read`;
}

// Helper to generate a slug from a title
function generateSlug(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// REST API Endpoints

// 1. GET ALL posts (with filter and search support)
app.get('/api/posts', (req, res) => {
  let posts = readPosts();
  const { search, category, tag } = req.query;

  // Apply filters
  if (category) {
    const catLower = category.toLowerCase();
    posts = posts.filter(post => post.category && post.category.toLowerCase() === catLower);
  }

  if (tag) {
    const tagLower = tag.toLowerCase();
    posts = posts.filter(post => post.tags && post.tags.some(t => t.toLowerCase() === tagLower));
  }

  if (search) {
    const query = search.toLowerCase().trim();
    posts = posts.filter(post => 
      (post.title && post.title.toLowerCase().includes(query)) ||
      (post.summary && post.summary.toLowerCase().includes(query)) ||
      (post.content && post.content.toLowerCase().includes(query))
    );
  }

  // Sort by date descending (newest first)
  posts.sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json(posts);
});

// 2. GET SINGLE post by ID
app.get('/api/posts/:id', (req, res) => {
  const posts = readPosts();
  const post = posts.find(p => p.id === req.params.id);
  
  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }
  
  res.json(post);
});

// 3. CREATE a new post
app.post('/api/posts', (req, res) => {
  const { title, summary, content, category, tags, coverImage, author } = req.body;

  // Simple validation
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and Content are required fields' });
  }

  const posts = readPosts();
  
  // Create new post structure
  const newPost = {
    id: Date.now().toString(), // robust simple unique string ID
    title,
    slug: generateSlug(title),
    summary: summary || (content.length > 150 ? content.substring(0, 147) + '...' : content),
    content,
    category: category || 'General',
    tags: Array.isArray(tags) ? tags : [],
    coverImage: coverImage || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800&auto=format&fit=crop&q=60', // beautiful default cover
    date: new Date().toISOString().split('T')[0], // YYYY-MM-DD
    readTime: calculateReadTime(content),
    author: author || 'Anonymous Writer'
  };

  posts.push(newPost);
  
  if (writePosts(posts)) {
    res.status(201).json(newPost);
  } else {
    res.status(500).json({ error: 'Failed to save post data' });
  }
});

// 4. UPDATE an existing post
app.put('/api/posts/:id', (req, res) => {
  const { title, summary, content, category, tags, coverImage, author } = req.body;
  const posts = readPosts();
  const postIndex = posts.findIndex(p => p.id === req.params.id);

  if (postIndex === -1) {
    return res.status(404).json({ error: 'Post not found' });
  }

  const existingPost = posts[postIndex];

  // Merge updates
  const updatedPost = {
    ...existingPost,
    title: title !== undefined ? title : existingPost.title,
    slug: title !== undefined ? generateSlug(title) : existingPost.slug,
    summary: summary !== undefined ? summary : existingPost.summary,
    content: content !== undefined ? content : existingPost.content,
    category: category !== undefined ? category : existingPost.category,
    tags: Array.isArray(tags) ? tags : existingPost.tags,
    coverImage: coverImage !== undefined ? coverImage : existingPost.coverImage,
    author: author !== undefined ? author : existingPost.author,
    // Recalculate read time if content was updated
    readTime: content !== undefined ? calculateReadTime(content) : existingPost.readTime
  };

  posts[postIndex] = updatedPost;

  if (writePosts(posts)) {
    res.json(updatedPost);
  } else {
    res.status(500).json({ error: 'Failed to update post data' });
  }
});

// 5. DELETE a post
app.delete('/api/posts/:id', (req, res) => {
  const posts = readPosts();
  const postIndex = posts.findIndex(p => p.id === req.params.id);

  if (postIndex === -1) {
    return res.status(404).json({ error: 'Post not found' });
  }

  posts.splice(postIndex, 1);

  if (writePosts(posts)) {
    res.json({ message: 'Post successfully deleted' });
  } else {
    res.status(500).json({ error: 'Failed to delete post data' });
  }
});

// Serve frontend SPA for all other requests (supporting frontend routing if they reload)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 Server running on: http://localhost:${PORT}`);
  console.log(`📂 Serving static files from 'public' directory`);
  console.log(`💾 JSON Data Store active at: ${DATA_FILE}`);
  console.log(`==================================================`);
});

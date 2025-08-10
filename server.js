// server.js
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting storage (in production, use Redis)
const rateLimitStore = new Map();

// Middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Static file serving with caching
app.use('/public', express.static(path.join(__dirname, 'public'), {
    maxAge: '7d',
    etag: true,
    lastModified: true
}));

app.use(express.static(__dirname, {
    maxAge: '1d',
    etag: true
}));

// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

// Request logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Rate limiting helper
function checkRateLimit(ip, maxRequests = 5, windowMs = 60000) {
    const now = Date.now();
    const userRequests = rateLimitStore.get(ip) || [];
    
    // Remove old requests outside the window
    const validRequests = userRequests.filter(time => now - time < windowMs);
    
    if (validRequests.length >= maxRequests) {
        return false;
    }
    
    validRequests.push(now);
    rateLimitStore.set(ip, validRequests);
    
    // Cleanup old entries periodically
    if (rateLimitStore.size > 1000) {
        const cutoff = now - windowMs * 2;
        for (const [key, requests] of rateLimitStore.entries()) {
            const validReqs = requests.filter(time => time > cutoff);
            if (validReqs.length === 0) {
                rateLimitStore.delete(key);
            } else {
                rateLimitStore.set(key, validReqs);
            }
        }
    }
    
    return true;
}

// API Routes
app.post('/api/lead', (req, res) => {
    const clientIP = req.ip || req.connection.remoteAddress || 'unknown';
    
    // Rate limiting
    if (!checkRateLimit(clientIP, 3, 300000)) { // 3 requests per 5 minutes
        return res.status(429).json({
            ok: false,
            error: 'Too many requests. Please try again later.'
        });
    }
    
    try {
        const { name, email, business, message, website } = req.body;
        
        // Honeypot check
        if (website) {
            console.log(`Spam attempt from IP: ${clientIP}`);
            return res.status(400).json({
                ok: false,
                error: 'Invalid submission'
            });
        }
        
        // Validation
        if (!name || !email || !message) {
            return res.status(400).json({
                ok: false,
                error: 'Missing required fields'
            });
        }
        
        if (typeof name !== 'string' || name.length > 100) {
            return res.status(400).json({
                ok: false,
                error: 'Invalid name'
            });
        }
        
        if (typeof email !== 'string' || !email.includes('@') || email.length > 200) {
            return res.status(400).json({
                ok: false,
                error: 'Invalid email'
            });
        }
        
        if (typeof message !== 'string' || message.length > 2000) {
            return res.status(400).json({
                ok: false,
                error: 'Message too long'
            });
        }
        
        // Log the lead (in production, send to n8n/Sheets/CRM)
        console.log('\n=== NEW LEAD ===');
        console.log('Time:', new Date().toISOString());
        console.log('IP:', clientIP);
        console.log('Name:', name);
        console.log('Email:', email);
        console.log('Business:', business || 'Not specified');
        console.log('Message:', message);
        console.log('===============\n');
        
        // TODO: Forward to n8n webhook, Google Sheets, or email service
        // Example: await forwardToN8N({ name, email, business, message });
        
        res.json({ ok: true });
        
    } catch (error) {
        console.error('Lead submission error:', error);
        res.status(500).json({
            ok: false,
            error: 'Internal server error'
        });
    }
});

// Health check
app.get('/healthz', (req, res) => {
    res.json({
        ok: true,
        time: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Simple text routes
app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(`User-agent: *
Allow: /

Sitemap: https://mnl-ai.com/sitemap.xml`);
});

app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://mnl-ai.com/</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <priority>1.0</priority>
  </url>
</urlset>`);
});

app.get('/privacy', (req, res) => {
    res.type('text/plain');
    res.send(`Privacy Policy - MNL-AI

We collect minimal personal information only when you contact us.
Your data is never sold or shared with third parties.
Contact: hello@mnl-ai.com for questions.

Last updated: ${new Date().toISOString().split('T')[0]}`);
});

app.get('/terms', (req, res) => {
    res.type('text/plain');
    res.send(`Terms of Service - MNL-AI

Services are provided "as is" without warranty.
Pricing and terms subject to change with notice.
Contact: hello@mnl-ai.com for questions.

Last updated: ${new Date().toISOString().split('T')[0]}`);
});

// Catch-all route - serve index.html for SPA
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        ok: false,
        error: 'Internal server error'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 MNL-AI server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/healthz`);
    console.log(`🤖 Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('Received SIGTERM, shutting down gracefully');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('Received SIGINT, shutting down gracefully');
    process.exit(0);
});

module.exports = app;
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import bcrypt from 'bcrypt';

// Define user roles
type UserRole = 'admin' | 'approver' | 'user';

// Extend the Express session data type
declare module 'express-session' {
  interface SessionData {
    user?: { id: number; name: string; role: UserRole };
  }
}

const app = express();
const port = process.env.PORT || 8080;

app.use(cors({
    origin: 'http://localhost:5173', // Allow frontend to connect
    credentials: true,
}));
app.use(express.json());

// PostgreSQL connection pool
const pool = new Pool({
  user: process.env.POSTGRES_USER,
  host: process.env.DB_HOST || 'db',
  database: process.env.POSTGRES_DB,
  password: process.env.POSTGRES_PASSWORD,
  port: 5432,
});

// Session store setup
const PgStore = connectPgSimple(session);
const sessionStore = new PgStore({
  pool: pool,
  tableName: 'user_sessions',
  createTableIfMissing: true,
});

// Session middleware
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret === 'BYTT_DENNE_MED_EN_SIKKER_NOKKEL') {
  console.error('FATAL ERROR: SESSION_SECRET is not set or is insecure. Please set it in docker-compose.yml and restart.');
  process.exit(1);
}

app.use(session({
  store: sessionStore,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24, // 1 day
    sameSite: 'lax'
  },
}));

// --- Database Schema Setup ---

const setupDatabase = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Create custom type for user roles
    const res = await client.query("SELECT 1 FROM pg_type WHERE typname = 'user_role'");
    if (res.rows.length === 0) {
        await client.query("CREATE TYPE user_role AS ENUM ('admin', 'approver', 'user');");
        console.log('Type "user_role" created.');
    }

    // Create users table with the new role type
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role user_role DEFAULT 'user' NOT NULL
      );
    `);
    console.log('"users" table is ready');

    // Create items table
    await client.query(`
      CREATE TABLE IF NOT EXISTS items (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT
      );
    `);
    console.log('"items" table is ready');

    // Seed initial admin user if no users exist
    const users = await client.query('SELECT * FROM users');
    if (users.rows.length === 0) {
      console.log('No users found. Seeding initial admin user...');
      const saltRounds = 10;
      // IMPORTANT: Change this default password in a real application
      const passwordHash = await bcrypt.hash('admin', saltRounds);
      await client.query(
        'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)',
        ['admin', passwordHash, 'admin']
      );
      console.log('Initial admin user created with username "admin" and password "admin"');
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error setting up database', err);
    process.exit(1); // Exit if DB setup fails
  } finally {
    client.release();
  }
};

// Connect to DB and setup schema
setupDatabase().catch(err => {
    console.error("Failed to setup database on startup:", err);
    process.exit(1);
});


// --- Auth Middleware ---

const ensureAuthenticated = (req: Request, res: Response, next: NextFunction) => {
  console.log(`[Auth Check] Path: ${req.path}, Session User:`, req.session.user);
  if (req.session.user) {
    next();
  } else {
    res.status(401).json({ message: 'Unauthorized: You must be logged in.' });
  }
};

const ensureAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (req.session.user?.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Forbidden: Administrator access required.' });
  }
};


// --- API Endpoints ---

// GET /api/me - Get current user's session
app.get('/api/me', ensureAuthenticated, (req, res) => {
  res.status(200).json({ user: req.session.user });
});

// POST /api/login
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  try {
    const userResult = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    const user = userResult.rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    req.session.user = { id: user.id, name: user.username, role: user.role };
    console.log('[Login Success] Session set for user:', req.session.user);
    res.status(200).json({ message: 'Login successful', user: req.session.user });
  } catch (err) {
    console.error('Error during user login:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /api/logout
app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ message: 'Could not log out, please try again.' });
    }
    res.status(200).json({ message: 'Logout successful' });
  });
});

// POST /api/register - Public user registration
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  // Basic password strength check (example)
  if (password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters long' });
  }

  try {
    const userExists = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    if (userExists.rows.length > 0) {
      return res.status(409).json({ message: 'Username already taken' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // New users are always created with the 'user' role
    const newUser = await pool.query(
      'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) RETURNING id, username, role',
      [username, passwordHash, 'user']
    );

    res.status(201).json({ message: 'User registered successfully. You can now log in.', user: newUser.rows[0] });
  } catch (err) {
    console.error('Error during public user registration:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Admin User Management ---

const adminRouter = express.Router();
adminRouter.use(ensureAuthenticated, ensureAdmin);

// GET /api/admin/users - Get all users
adminRouter.get('/users', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, username, role FROM users ORDER BY id ASC');
        res.status(200).json(result.rows);
    } catch (err) {
        console.error('Error fetching users:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /api/admin/register - Register a new user
adminRouter.post('/register', async (req, res) => {
  const { username, password, role } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({ message: 'Username, password, and role are required' });
  }
  if (!['admin', 'approver', 'user'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified' });
  }

  try {
    const userExists = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    if (userExists.rows.length > 0) {
      return res.status(409).json({ message: 'Username already taken' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const newUser = await pool.query(
      'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) RETURNING id, username, role',
      [username, passwordHash, role]
    );

    res.status(201).json({ message: 'User registered successfully', user: newUser.rows[0] });
  } catch (err) {
    console.error('Error during user registration:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PUT /api/admin/users/:id - Update a user's role
adminRouter.put('/users/:id', async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!role || !['admin', 'approver', 'user'].includes(role)) {
        return res.status(400).json({ message: 'A valid role is required' });
    }

    try {
        const result = await pool.query(
            'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, username, role',
            [role, id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error(`Error updating user ${id}:`, err);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// DELETE /api/admin/users/:id - Delete a user
adminRouter.delete('/users/:id', async (req, res) => {
    const { id } = req.params;
    const currentUserId = req.session.user?.id;

    if (Number(id) === currentUserId) {
        return res.status(400).json({ message: 'You cannot delete your own account.' });
    }

    try {
        const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({ message: 'User deleted successfully' });
    } catch (err) {
        console.error(`Error deleting user ${id}:`, err);
        res.status(500).json({ message: 'Internal server error' });
    }
});

app.use('/api/admin', adminRouter);


// --- Item API Endpoints (example, protected) ---

// All item endpoints require a user to be logged in now
app.use('/api/items', ensureAuthenticated);

app.post('/api/items', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is a required field' });
    }
    const newItem = await pool.query(
      'INSERT INTO items (name, description) VALUES ($1, $2) RETURNING *',
      [name, description]
    );
    res.status(201).json(newItem.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/items', async (req, res) => {
  try {
    const allItems = await pool.query('SELECT * FROM items ORDER BY id ASC');
    res.json(allItems.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Example of a role-specific endpoint
app.put('/api/items/:id/approve', ensureAuthenticated, (req, res, next) => {
    // Only admins or approvers can access this
    if (req.session.user?.role === 'admin' || req.session.user?.role === 'approver') {
        next();
    } else {
        res.status(403).json({ message: 'Forbidden: You do not have permission to approve items.' });
    }
}, async (req, res) => {
    // In a real app, you'd update the item's status here
    const { id } = req.params;
    console.log(`Item ${id} approved by ${req.session.user?.name}`);
    res.status(200).json({ message: `Item ${id} approved successfully.` });
});


app.listen(port, () => {
  console.log(`Backend server is running on http://localhost:${port}`);
});

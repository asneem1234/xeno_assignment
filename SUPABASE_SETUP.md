================================================================================
SUPABASE POSTGRESQL SETUP GUIDE
================================================================================

🗃️ Getting Your Supabase PostgreSQL Connection URL
--------------------------------------------------------------------------------

1. Go to: https://supabase.com
2. Sign in and select your project (or create a new one)
3. Click "Project Settings" (gear icon) in the left sidebar
4. Go to "Database" section
5. Scroll to "Connection string"
6. Click the "URI" tab
7. Copy the connection string - it looks like:

   postgresql://postgres.xxxxx:[YOUR-PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres

8. Replace [YOUR-PASSWORD] with your database password
   (If you forgot it, you can reset it in Settings > Database > Database password)


📝 Update Your .env File
--------------------------------------------------------------------------------

Replace this line in your .env file:

DATABASE_URL="postgresql://postgres.xxxxx:[YOUR-PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres"

With your actual connection string.


🚀 Migrate Your Database
--------------------------------------------------------------------------------

After updating .env, run these commands:

# 1. Install PostgreSQL client (if not already installed)
npm install pg

# 2. Generate Prisma client with PostgreSQL
npx prisma generate

# 3. Push schema to Supabase PostgreSQL
npx prisma db push

# 4. (Optional) Seed the database with demo data
npm run seed

# 5. Start the application
npm start


✅ Verify Connection
--------------------------------------------------------------------------------

If everything works, you should see:
✓ Prisma schema pushed to PostgreSQL
✓ Server starts without errors
✓ You can login at http://localhost:3000


🌐 For Deployment (Railway/Render/Vercel)
--------------------------------------------------------------------------------

Just set the DATABASE_URL environment variable in your deployment platform:

1. Go to your deployment platform settings
2. Add environment variable:
   - Name: DATABASE_URL
   - Value: your-supabase-connection-string

3. Add other required environment variables:
   - JWT_SECRET
   - SHOPIFY_API_KEY
   - SHOPIFY_API_SECRET
   - SHOPIFY_ACCESS_TOKEN
   - SHOPIFY_STORE_DOMAIN

4. Deploy!


💡 Benefits of PostgreSQL over SQLite
--------------------------------------------------------------------------------

✅ Persistent storage (data survives deployments)
✅ Concurrent connections (multiple users)
✅ Better performance for analytics queries
✅ Production-ready
✅ Free tier on Supabase (500MB storage)


⚠️ Important Notes
--------------------------------------------------------------------------------

• Never commit your .env file to GitHub (it's already in .gitignore)
• The connection string contains your password - keep it secret
• Supabase free tier limits: 500MB storage, 2GB bandwidth/month
• For production, consider upgrading or using connection pooling


================================================================================
Need Help? Check the documentation or contact support
================================================================================

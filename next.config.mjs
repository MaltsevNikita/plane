/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig = {
  // Статический экспорт в ./out — для GitHub Pages
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  // На GitHub Pages проект живёт в подкаталоге /<repo>, поэтому нужен basePath.
  // Задаётся переменной окружения при сборке (см. .github/workflows/deploy.yml).
  basePath,
};

export default nextConfig;

// Імпортуємо необхідні модулі
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { program } from 'commander';

// --- Частина 1: Параметри командного рядка ---
program
  .requiredOption('-h, --host <type>', 'Адреса сервера')
  .requiredOption('-p, --port <type>', 'Порт сервера')
  .requiredOption('-c, --cache <type>', 'Шлях до директорії кешу');

program.parse(process.argv);
const options = program.opts();

// Створюємо директорію кешу, якщо її не існує
try {
  await fs.mkdir(options.cache, { recursive: true });
  console.log(`Директорія кешу готова: ${options.cache}`);
} catch (err) {
  console.error(`Не вдалося створити директорію кешу: ${err.message}`);
  process.exit(1); // Виходимо, якщо не можемо створити кеш
}

// --- Частина 2 і 3: Логіка сервера (поки що заглушка) ---

// Головна функція-обробник (поки просто)
const serverHandler = async (req, res) => {
  console.log(`Отримано запит: ${req.method} ${req.url}`);
  res.writeHead(200);
  res.end('Сервер працює!');
};

// --- Запуск сервера ---
const server = http.createServer(serverHandler);

server.listen(options.port, options.host, () => {
  console.log(`Проксі-сервер запущено на http://${options.host}:${options.port}`);
  console.log(`Директорія кешу: ${options.cache}`);
});
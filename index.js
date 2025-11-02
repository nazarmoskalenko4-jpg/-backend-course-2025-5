// Імпортуємо необхідні модулі
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { program } from 'commander';
// import superagent from 'superagent'; // поки не потрібен

// --- Частина 1: Параметри командного рядка ---
program
  .requiredOption('-h, --host <type>', 'Адреса сервера')
  .requiredOption('-p, --port <type>', 'Порт сервера')
  .requiredOption('-c, --cache <type>', 'Шлях до директорії кешу');

program.parse(process.argv);
const options = program.opts();

try {
  await fs.mkdir(options.cache, { recursive: true });
  console.log(`Директорія кешу готова: ${options.cache}`);
} catch (err) {
  console.error(`Не вдалося створити директорію кешу: ${err.message}`);
  process.exit(1);
}

// --- Частина 2 і 3: Логіка сервера ---

const serverHandler = async (req, res) => {
  // Витягуємо код картинки з URL (наприклад, /200 -> 200)
  const match = req.url.match(/^\/(\d+)$/);

  if (!match) {
  // Кажемо браузеру, що це звичайний текст у кодуванні UTF-8
  res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); 
  res.end('Неправильний URL. Потрібен формат /<код_статусу>');
  return;
}

  const httpCode = match[1];
  const cachePath = path.join(options.cache, `${httpCode}.jpeg`);

  switch (req.method) {
    case 'GET':
      await handleGetRequest(res, cachePath, httpCode);
      break;
    case 'PUT':
      await handlePutRequest(req, res, cachePath);
      break;
    case 'DELETE':
      await handleDeleteRequest(res, cachePath);
      break;
    default:
      res.writeHead(405); // Method Not Allowed
      res.end('Method Not Allowed');
  }
};

// Функція для обробки GET-запитів (поки ТІЛЬКИ з кешу)
async function handleGetRequest(res, cachePath, httpCode) {
  try {
    const data = await fs.readFile(cachePath);
    console.log(`[${httpCode}] Віддаю картинку з кешу`);

    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    res.end(data);
  } catch (error) {
    // Якщо файлу немає, повертаємо 404 (поки що)
    console.log(`[${httpCode}] Картинки в кеші немає.`);
    res.writeHead(404); // Not Found
    res.end('Not Found in cache');
  }
}

// Функція для обробки PUT-запитів
async function handlePutRequest(req, res, cachePath) {
  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const imageData = Buffer.concat(chunks);

    await fs.writeFile(cachePath, imageData);
    console.log(`Збережено в кеш: ${cachePath}`);

    res.writeHead(201); // Created
    res.end('Created');
  } catch (error) {
    console.error(`Помилка при записі в кеш: ${error.message}`);
    res.writeHead(500);
    res.end('Помилка на сервері');
  }
}

// Функція для обробки DELETE-запитів
async function handleDeleteRequest(res, cachePath) {
  try {
    await fs.unlink(cachePath);
    console.log(`Видалено з кешу: ${cachePath}`);

    res.writeHead(200); // OK
    res.end('OK');
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.writeHead(404); // Not Found
      res.end('Not Found');
    } else {
      console.error(`Помилка при видаленні: ${error.message}`);
      res.writeHead(500);
      res.end('Помилка на сервері');
    }
  }
}

// --- Запуск сервера ---
const server = http.createServer(serverHandler);

server.listen(options.port, options.host, () => {
  console.log(`Проксі-сервер запущено на http://${options.host}:${options.port}`);
  console.log(`Директорія кешу: ${options.cache}`);
});
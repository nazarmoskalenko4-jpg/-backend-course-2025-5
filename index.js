// Імпортуємо необхідні модулі
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { program } from 'commander';
import superagent from 'superagent';

//Параметри командного рядка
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
  process.exit(1);
}

// Логіка сервера

// Головна функція serverHandler
const serverHandler = async (req, res) => {
  // Дивимося, який URL запитали (наприклад, "/200")
  const match = req.url.match(/^\/(\d+)$/);

  // Якщо URL не схожий на /<число> (наприклад, це / або /abc)
  if (!match) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Неправильний URL. Потрібен формат /<код_статусу>, наприклад /200');
    return;
  }

  // Дістаємо код (наприклад, "200") і готуємо шлях до файлу в кеші
  const httpCode = match[1];
  const cachePath = path.join(options.cache, `${httpCode}.jpeg`);

  // Дивимося, який метод запиту (GET, PUT, DELETE)
  switch (req.method) {
    
    // Обробка GET (отримати картинку)
    case 'GET':
      try {
        // Намагаємось прочитати з кешу
        const data = await fs.readFile(cachePath);
        
        // Якщо вийшло - віддаємо з кешу
        console.log(`[${httpCode}] Віддаю картинку з кешу`);
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        res.end(data);

      } catch (error) {
        // Якщо в кеші немає (сталася помилка)
        console.log(`[${httpCode}] Картинки в кеші немає. Запитую http.cat...`);
        
        // http.cat 
        const url = `https://http.cat/${httpCode}`; 

        try {
          const response = await superagent.get(url).responseType('arraybuffer');

          // Зберегли в кеш для наступного разу
          await fs.writeFile(cachePath, response.body);
          console.log(`[${httpCode}] Картинка збережена в кеш.`);

          // Віддали клієнту
          res.writeHead(200, { 'Content-Type': 'image/jpeg' });
          res.end(response.body);

        } catch (fetchError) {
          // Якщо і http.cat не знайшов (напр. /999)
          console.log(`[${httpCode}] Помилка запиту до http.cat: ${fetchError.message}`);
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found (Failed to fetch from http.cat)');
        }
      }
      break; 

    // Обробка PUT (завантажити або замінити картинку в кеш)
    case 'PUT':
      try {
        // Збираємо тіло запиту (картинку)
        const chunks = [];
        for await (const chunk of req) {
          chunks.push(chunk);
        }
        const imageData = Buffer.concat(chunks);
        
        // Пишемо у файл
        await fs.writeFile(cachePath, imageData);
        console.log(`Збережено в кеш: ${cachePath}`);
        
        res.writeHead(201); 
        res.end('Created');

      } catch (error) {
        console.error(`Помилка при записі в кеш: ${error.message}`);
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Помилка на сервері');
      }
      break; 

    // Обробка DELETE (видалити картинку з кешу)
    case 'DELETE':
      try {
        // Намагаємось видалити файл
        await fs.unlink(cachePath);
        console.log(`Видалено з кешу: ${cachePath}`);
        
        res.writeHead(200); 
        res.end('OK');

      } catch (error) {
        if (error.code === 'ENOENT') {
          // Файлу і так не було
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
        } else {
          // Якась інша помилка
          console.error(`Помилка при видаленні: ${error.message}`);
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Помилка на сервері');
        }
      }
      break; 

    // Інші методи 
    default:
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
  }
};

// Запуск сервера
const server = http.createServer(serverHandler);

server.listen(options.port, options.host, () => {
  console.log(`Проксі-сервер запущено на http://${options.host}:${options.port}`);
  console.log(`Директорія кешу: ${options.cache}`);
});
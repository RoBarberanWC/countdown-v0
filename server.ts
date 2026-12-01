import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createCanvas, registerFont } from 'canvas';
import GIFEncoder from 'gif-encoder-2';
import axios from 'axios';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // ─── Figma API Logic ───────────────────────────────────────────────────────

  const FIGMA_API_TOKEN = process.env.FIGMA_API_TOKEN;

  try {
    const fontPath = path.join(process.cwd(), 'public', 'fonts', 'Inter-Bold.ttf');
    console.log(`[Timer] Registering font from: ${fontPath}`);
    registerFont(fontPath, { family: 'Inter' });
    console.log('[Timer] Font registered successfully');
  } catch (e) {
    console.warn('[Timer] Could not register font, using default:', e);
  }

  function figmaColorToHex(color: { r: number; g: number; b: number }) {
    const r = Math.round(color.r * 255).toString(16).padStart(2, '0');
    const g = Math.round(color.g * 255).toString(16).padStart(2, '0');
    const b = Math.round(color.b * 255).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`.toUpperCase();
  }

  function findNodeByNames(node: any, names: string[]): any {
    const upperNames = names.map(n => n.toUpperCase());
    if (node.name && upperNames.includes(node.name.toUpperCase())) {
      return node;
    }
    if (node.children) {
      for (const child of node.children) {
        const found = findNodeByNames(child, names);
        if (found) return found;
      }
    }
    return null;
  }

  // Helper to find the largest frame if no specific name matches
  function findLargestFrame(node: any): any {
    let largest: any = null;
    let maxArea = 0;

    function traverse(n: any) {
      // Check if it's a visual node that could have dimensions
      const w = n.absoluteBoundingBox?.width || n.absoluteRenderBounds?.width || n.size?.x || n.width || 0;
      const h = n.absoluteBoundingBox?.height || n.absoluteRenderBounds?.height || n.size?.y || n.height || 0;
      
      if (w > 0 && h > 0) {
        const area = w * h;
        if (area > maxArea) {
          maxArea = area;
          largest = n;
        }
      }
      
      if (n.children) {
        for (const child of n.children) {
          traverse(child);
        }
      }
    }

    traverse(node);
    return largest;
  }

  app.post('/api/figma/extract', async (req, res) => {
    const { url } = req.body;
    
    if (!FIGMA_API_TOKEN) {
      return res.status(500).json({ message: 'Figma API Token no configurado en el servidor.' });
    }

    const fileKeyMatch = url.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
    if (!fileKeyMatch) {
      return res.status(400).json({ message: 'URL de Figma inválida.' });
    }
    const fileKey = fileKeyMatch[1];

    const urlObj = new URL(url.replace(/#/g, '?'));
    let nodeId = urlObj.searchParams.get('node-id');
    const apiNodeId = nodeId ? nodeId.replace('-', ':') : null;

    const SEARCH_NAMES = ['CONTADOR', 'TIMER', 'COUNTDOWN', 'RELOJ', 'COUNTER', 'TIMER_EMAIL', 'RELOJ_EMAIL'];

    try {
      let mainNode: any = null;
      let contentNode: any = null;
      let fileName = 'Archivo de Figma';
      let lastModified = '';
      let workaroundUsed = false;

      if (apiNodeId) {
        const response = await axios.get(`https://api.figma.com/v1/files/${fileKey}/nodes?ids=${apiNodeId}`, {
          headers: { 'X-Figma-Token': FIGMA_API_TOKEN }
        });
        
        const nodeData = response.data;
        mainNode = nodeData.nodes[apiNodeId]?.document;
        fileName = nodeData.name || 'Nodo Seleccionado';

        if (mainNode) {
          // Search for a specific "CONTADOR" node inside the selected frame
          contentNode = findNodeByNames(mainNode, SEARCH_NAMES);
          if (!contentNode) {
            contentNode = mainNode; // Fallback to the selected node itself
          }
        }
      } else {
        const response = await axios.get(`https://api.figma.com/v1/files/${fileKey}`, {
          headers: { 'X-Figma-Token': FIGMA_API_TOKEN }
        });
        const fileData = response.data;
        fileName = fileData.name;
        lastModified = fileData.lastModified;
        
        // Search for "CONTADOR" in the whole file
        mainNode = findNodeByNames(fileData.document, SEARCH_NAMES);
        
        if (!mainNode) {
          // Workaround: find the largest frame
          mainNode = findLargestFrame(fileData.document);
          if (mainNode) workaroundUsed = true;
        }
        contentNode = mainNode;
      }

      if (!mainNode) {
        return res.status(404).json({ 
          message: 'No se pudo encontrar un nodo válido. Asegurate de seleccionar un frame o nombrar uno como "CONTADOR".',
          fileName
        });
      }

      // Extract dimensions from the content node (the specific "CONTADOR" frame)
      console.log('Figma Node Found:', contentNode.name, 'Type:', contentNode.type);
      console.log('Bounding Box:', contentNode.absoluteBoundingBox);
      console.log('Render Bounds:', contentNode.absoluteRenderBounds);
      console.log('Size:', contentNode.size);

      const width = Math.round(
        contentNode.absoluteBoundingBox?.width || 
        contentNode.absoluteRenderBounds?.width || 
        contentNode.size?.x ||
        contentNode.width ||
        600
      );
      const height = Math.round(
        contentNode.absoluteBoundingBox?.height || 
        contentNode.absoluteRenderBounds?.height || 
        contentNode.size?.y ||
        contentNode.height ||
        150
      );
      console.log('Extracted Dimensions:', width, 'x', height);

      // Extract colors
      let bgColor = '#FFD500'; 
      let textColor = '#000000';
      let accentColor = '#DD1D21'; 

      // Background color comes from the main node
      if (mainNode.fills && mainNode.fills.length > 0) {
        const fill = mainNode.fills.find((f: any) => f.type === 'SOLID');
        if (fill && fill.color) {
          bgColor = figmaColorToHex(fill.color);
        }
      }

      // Text and accent colors come from searching inside the content node (or main node)
      const textNode = findNodeByNames(contentNode, ['TEXTO', 'TEXT', 'NUMEROS', 'NUMBERS', 'FOREGROUND']);
      if (textNode && textNode.fills && textNode.fills.length > 0) {
        const fill = textNode.fills.find((f: any) => f.type === 'SOLID');
        if (fill && fill.color) textColor = figmaColorToHex(fill.color);
      }

      const accentNode = findNodeByNames(contentNode, ['ACENTO', 'ACCENT', 'HIGHLIGHT', 'BRAND']);
      if (accentNode && accentNode.fills && accentNode.fills.length > 0) {
        const fill = accentNode.fills.find((f: any) => f.type === 'SOLID');
        if (fill && fill.color) accentColor = figmaColorToHex(fill.color);
      }

      res.json({
        name: fileName,
        lastEdited: lastModified ? new Date(lastModified).toLocaleString() : 'N/A',
        width,
        height,
        bgColor,
        textColor,
        accentColor,
        workaroundUsed,
        nodeName: contentNode.name
      });

    } catch (error: any) {
      console.error('Figma API Error:', error.response?.data || error.message);
      res.status(error.response?.status || 500).json({ 
        message: 'Error al conectar con la API de Figma. Verificá el Token y la URL.' 
      });
    }
  });

  // ─── GIF Timer Logic ───────────────────────────────────────────────────────

  function hexToRgb(hex: string): [number, number, number] {
    const clean = hex.replace('#', '');
    const bigint = parseInt(clean, 16);
    return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
  }

  function pad(n: number) {
    return String(n).padStart(2, '0');
  }

  function shadeColor(hex: string, percent: number) {
    const [r, g, b] = hexToRgb(hex);
    const t = percent < 0 ? 0 : 255;
    const p = Math.abs(percent) / 100;
    const nr = Math.round((t - r) * p) + r;
    const ng = Math.round((t - g) * p) + g;
    const nb = Math.round((t - b) * p) + b;
    return `rgb(${nr},${ng},${nb})`;
  }

  function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function renderFrame(canvas: any, opts: any, timeLeft: any) {
    const ctx = canvas.getContext('2d');
    const { width, height, bg, fg, accent, showLabel, expiredText, daysLabel, hoursLabel, minutesLabel, secondsLabel } = opts;

    // Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (timeLeft.expired) {
      ctx.fillStyle = fg;
      ctx.font = `bold ${Math.floor(height * 0.3)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(expiredText, width / 2, height / 2);
      return;
    }

    const units = [
      { value: pad(timeLeft.days), label: daysLabel },
      { value: pad(timeLeft.hours), label: hoursLabel },
      { value: pad(timeLeft.minutes), label: minutesLabel },
      { value: pad(timeLeft.seconds), label: secondsLabel },
    ];

    const colWidth = width / 4;
    const numberSize = Math.min(Math.floor(height * 0.5), Math.floor(colWidth * 0.65));
    const labelSize = Math.floor(height * 0.12);
    const separatorSize = Math.floor(height * 0.3);

    units.forEach((unit, i) => {
      const cx = colWidth * i + colWidth / 2;

      // Subtle box background - adaptive to background brightness
      const [r, g, b] = hexToRgb(bg);
      const brightness = (r * 299 + g * 587 + b * 114) / 1000;
      const boxColor = brightness < 40 ? shadeColor(bg, 15) : shadeColor(bg, -10);

      const boxPad = Math.max(2, Math.floor(width * 0.01));
      const boxW = colWidth - boxPad * 2;
      const boxH = height - boxPad * 2;
      ctx.fillStyle = boxColor;
      roundRect(ctx, colWidth * i + boxPad, boxPad, boxW, boxH, Math.min(8, height * 0.1));
      ctx.fill();

      // Accent top bar
      ctx.fillStyle = accent;
      roundRect(ctx, colWidth * i + boxPad, boxPad, boxW, Math.max(2, height * 0.03), 2);
      ctx.fill();

      // Number
      ctx.fillStyle = fg;
      ctx.font = `bold ${numberSize}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const numberY = showLabel ? height * 0.4 : height / 2;
      ctx.fillText(unit.value, cx, numberY);

      // Label
      if (showLabel) {
        ctx.fillStyle = shadeColor(fg, -40);
        ctx.font = `${labelSize}px Inter, sans-serif`;
        ctx.fillText(unit.label, cx, height * 0.75);
      }

      // Separator between units (except last)
      if (i < 3) {
        ctx.fillStyle = shadeColor(fg, -50);
        ctx.font = `bold ${separatorSize}px Inter, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(':', colWidth * (i + 1) - 6, height * 0.42);
      }
    });
  }

  // ─── API Routes ────────────────────────────────────────────────────────────

  app.get(['/api/timer', '/api/timer.gif'], (req, res) => {
    try {
      console.log(`[Timer] Request: ${req.url}`);
      console.log(`[Timer] User-Agent: ${req.get('User-Agent')}`);
      console.log(`[Timer] Referer: ${req.get('Referer')}`);
      console.log(`[Timer] Accept: ${req.get('Accept')}`);
      const {
        end,
        bg = '1a1a2e',
        fg = 'ffffff',
        accent = 'e94560',
        width = '600',
        height = '150',
        label = 'true',
        expired: expiredText = "Time's up!",
        daysLabel = 'DÍAS',
        hoursLabel = 'HORAS',
        minutesLabel = 'MIN',
        secondsLabel = 'SEG',
      } = req.query;

      if (!end) {
        return res.status(400).send('Missing required param: end (ISO date)');
      }

      const endDate = new Date(end as string).getTime();
      
      if (isNaN(endDate)) {
        console.error(`[Timer] Invalid end date: ${end}`);
        return res.status(400).send('Error: Invalid end date format. Use ISO 8601');
      }

      const W = Math.min(800, Math.max(200, parseInt(width as string)));
      const H = Math.min(400, Math.max(80, parseInt(height as string)));
      const showLabel = label !== 'false';

      const opts = {
        width: W,
        height: H,
        bg: `#${bg}`,
        fg: `#${fg}`,
        accent: `#${accent}`,
        showLabel,
        expiredText,
        daysLabel,
        hoursLabel,
        minutesLabel,
        secondsLabel,
      };

      console.log(`[Timer] Generating GIF: ${W}x${H}, end: ${end}`);
      
      // Use non-stream mode for simpler buffer retrieval
      const encoder = new GIFEncoder(W, H, 'neuquant', false);
      encoder.setDelay(1000);
      encoder.setRepeat(0);
      encoder.setQuality(1); // Best quality
      encoder.start();

      let canvas;
      try {
        canvas = createCanvas(W, H);
      } catch (canvasErr) {
        console.error('[Timer] Failed to create canvas:', canvasErr);
        return res.status(500).send('Server Error: Canvas support missing');
      }

      const now = Date.now();
      const diff = Math.max(0, endDate - now);
      const totalSecondsBase = Math.floor(diff / 1000);

      const framesCount = 1;
      console.log(`[Timer] Total seconds: ${totalSecondsBase}, Frames to generate: ${framesCount}`);

      for (let i = 0; i < framesCount; i++) {
        const currentTotalSeconds = Math.max(0, totalSecondsBase - i);
        const timeLeft = {
          days: Math.floor(currentTotalSeconds / 86400),
          hours: Math.floor((currentTotalSeconds % 86400) / 3600),
          minutes: Math.floor((currentTotalSeconds % 3600) / 60),
          seconds: currentTotalSeconds % 60,
          expired: currentTotalSeconds === 0,
        };

        try {
          renderFrame(canvas, opts, timeLeft);
          encoder.addFrame(canvas.getContext('2d') as any);
        } catch (frameErr) {
          console.error(`[Timer] Error rendering frame ${i}:`, frameErr);
          throw frameErr;
        }
      }

      encoder.finish();
      const buffer = encoder.out.getData();
      
      if (!buffer || buffer.length === 0) {
        console.error('[Timer] Generated buffer is empty');
        return res.status(500).send('Error: Generated GIF is empty');
      }

      console.log(`[Timer] GIF generated successfully: ${buffer.length} bytes`);

      res.set({
        'Content-Type': 'image/gif',
        'Content-Length': buffer.length.toString(),
        'Content-Disposition': 'inline; filename="countdown.gif"',
        'Cache-Control': 'no-cache, no-store, must-revalidate, proxy-revalidate, max-age=0',
        'Pragma': 'no-cache',
        'Expires': '0',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
        'Accept-Ranges': 'bytes',
        'Content-Transfer-Encoding': 'binary',
        'Vary': 'Accept, Accept-Encoding',
        'Connection': 'close'
      });

      res.send(buffer);
    } catch (err) {
      console.error(err);
      res.status(500).send('Error generating timer');
    }
  });

  // ─── Vite Middleware ───────────────────────────────────────────────────────

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

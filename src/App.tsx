import React, { useState, useEffect, useMemo } from 'react';
import { 
  Clock, 
  Settings, 
  Code, 
  Copy, 
  Check, 
  ExternalLink, 
  Zap, 
  Image as ImageIcon, 
  Mail,
  Palette,
  Calendar as CalendarIcon,
  ChevronRight,
  Info,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  Maximize,
  Ruler,
  ChevronDown,
  Layout,
  Menu,
  Sun,
  Moon,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, addDays, isAfter } from 'date-fns';
import { cn } from '@/src/lib/utils';
import { Toaster, toast } from 'sonner';

// --- Types ---

interface TimerConfig {
  endDate: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
  width: number;
  height: number;
  showLabels: boolean;
  expiredText: string;
}

interface Preset {
  id: string;
  name: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
}

const DEFAULT_PRESETS: Preset[] = [
  {
    id: 'shell-box',
    name: 'Shell Box',
    bgColor: '#FFD500',
    textColor: '#000000',
    accentColor: '#DD1D21',
  },
  {
    id: 'dark-mode',
    name: 'Dark Mode',
    bgColor: '#1a1a2e',
    textColor: '#ffffff',
    accentColor: '#e94560',
  }
];

// --- Components ---

const ColorInput = ({ 
  label, 
  value, 
  onChange, 
  disabled 
}: { 
  label: string; 
  value: string; 
  onChange: (val: string) => void;
  disabled?: boolean;
}) => (
  <div className="flex flex-col gap-2 p-4 rounded-2xl bg-honest-white border border-mentor-black/10 shadow-sm hover:border-mentor-black/30 transition-all group">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Palette className="h-3 w-3 text-mentor-black/30" />
        <label className="text-[10px] font-sans font-black uppercase tracking-widest text-mentor-black/50">{label}</label>
      </div>
      <div 
        className="h-4 w-4 rounded-full border border-mentor-black/10 shadow-inner" 
        style={{ backgroundColor: value }} 
      />
    </div>
    <div className="flex items-center gap-3">
      <div className="relative h-10 w-14 overflow-hidden rounded-xl border-2 border-mentor-black/5 shadow-sm transition-transform group-hover:scale-105">
        <input 
          type="color" 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="absolute -inset-4 h-[200%] w-[200%] cursor-pointer border-none bg-transparent"
        />
      </div>
      <div className="relative flex-1">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-mentor-black/30 font-bold">#</span>
        <input 
          type="text" 
          value={value.replace('#', '').toUpperCase()} 
          onChange={(e) => {
            const val = e.target.value;
            if (val.length <= 6) onChange(`#${val}`);
          }}
          disabled={disabled}
          className="h-10 w-full rounded-xl border border-mentor-black/10 bg-mentor-black/5 pl-7 pr-3 font-mono text-sm font-black focus:border-mentor-black focus:bg-honest-white focus:outline-none disabled:bg-mentor-black/5 disabled:text-mentor-black/30 transition-colors"
        />
      </div>
    </div>
    <div className="flex gap-1.5 mt-1">
      {['#FFD500', '#DD1D21', '#000000', '#FFFFFF', '#1a1a2e', '#e94560', '#4CAF50', '#2196F3'].map(color => (
        <button 
          key={color}
          onClick={() => onChange(color)}
          className="h-5 w-5 rounded-full border border-mentor-black/10 shadow-sm transition-all hover:scale-125 hover:z-10 active:scale-95"
          style={{ backgroundColor: color }}
          title={color}
        />
      ))}
    </div>
  </div>
);

const CodeBlock = ({ title, code, icon: Icon, variant = 'light', t }: { title: string; code: string; icon: any; variant?: 'light' | 'dark'; t: any }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Copiado al portapapeles');
    setTimeout(() => setCopied(false), 2000);
  };

  const isDark = variant === 'dark';

  return (
    <div className={cn(
      "group relative flex flex-col overflow-hidden rounded-xl border transition-all",
      isDark 
        ? "bg-mentor-black border-mentor-black/20 shadow-inner" 
        : "bg-mentor-black/5 border-mentor-black/10"
    )}>
      <div className={cn(
        "flex items-center justify-between border-b px-4 py-2.5",
        isDark ? "bg-mentor-black/50 border-mentor-black/20" : "bg-mentor-black/5 border-mentor-black/10"
      )}>
        <div className="flex items-center gap-2">
          <Icon className={cn("h-3.5 w-3.5", isDark ? "text-honest-white/40" : "text-mentor-black/40")} />
          <span className={cn(
            "text-[10px] font-mono font-bold uppercase tracking-wider",
            isDark ? "text-honest-white/70" : "text-mentor-black/70"
          )}>{title}</span>
        </div>
        <button 
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95",
            isDark 
              ? "bg-honest-white text-mentor-black hover:bg-honest-white/90" 
              : "bg-honest-white text-mentor-black/60 shadow-sm ring-1 ring-mentor-black/10 hover:bg-honest-white/90"
          )}
        >
          {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
          {copied ? t.copiado : t.copiar}
        </button>
      </div>
      <pre className={cn(
        "max-h-64 overflow-auto p-4 text-[11px] font-mono leading-relaxed",
        isDark ? "text-honest-white/80" : "text-mentor-black/80"
      )}>
        {code}
      </pre>
    </div>
  );
};

type Step = 'figma' | 'preset' | 'preview';

const LANGUAGES = [
  { code: 'es', name: 'Español', flag: '🇦🇷' },
  { code: 'pt', name: 'Português', flag: '🇧🇷' },
  { code: 'en', name: 'English', flag: '🇺🇸' },
] as const;

type LanguageCode = typeof LANGUAGES[number]['code'];

const TRANSLATIONS: Record<LanguageCode, any> = {
  es: {
    title: "Email Timer Generator",
    ownedMediaLab: "Owned Media Lab",
    step1: "1. Figma",
    step2: "2. Preset",
    step3: "3. Preview",
    connectFigma: "Conectar con Figma",
    figmaPlaceholder: "https://www.figma.com/file/...",
    connectButton: "Conectar Archivo",
    connecting: "Conectando...",
    figmaInfo: "Buscamos automáticamente el bloque con el nombre \"CONTADOR\" para extraer las dimensiones y la paleta de colores exacta.",
    selectPreset: "Seleccionar Preset",
    presetSub: "Elegí un estilo base o personalizá el tuyo.",
    connectedSuccess: "Conectado correctamente",
    fineAdjustments: "Ajustes Finos",
    background: "Fondo",
    text: "Texto",
    accent: "Acento",
    width: "Ancho",
    height: "Alto",
    backToFigma: "← Volver a Figma",
    generatePreview: "Generar Vista Previa →",
    days: "Días",
    hours: "Horas",
    minutes: "Min",
    seconds: "Seg",
    expired: "¡Oferta finalizada!",
    copiar: "Copiar",
    copiado: "Copiado",
    previewTitle: "Vista Previa",
    previewSub: "Así se verá tu contador en el email.",
    getTheCode: "Obtener el Código",
    getTheCodeSub: "Copiá e integrá el código en tu plataforma de email.",
    ampCode: "Código AMP (Interactivo)",
    gifCode: "Código GIF (Fallback)",
    fullCode: "Código Completo (Recomendado)",
    copyCode: "Copiar Código",
    backToPreset: "← Volver a Presets",
    savePreset: "Guardar como Preset",
    presetName: "Nombre del preset...",
    save: "Guardar",
    cancel: "Cancelar",
    endDate: "Fecha de Finalización",
    codeBlockDesc: "Este código usa una imagen GIF dinámica. Es el método más robusto y compatible con todos los clientes de correo (Gmail, Outlook, Emblue, etc.). Se actualiza automáticamente cada vez que el usuario abre el email.",
    ampWarning: "IMPORTANTE: El código AMP solo funciona en Gmail y Yahoo. Si usas Emblue u otros clientes, verás etiquetas como {{d}}. Para máxima compatibilidad, usá siempre el 'Código Recomendado' (GIF) de arriba.",
    lightMode: "Modo Claro",
    darkMode: "Modo Oscuro"
  },
  pt: {
    title: "Gerador de Cronômetro de E-mail",
    ownedMediaLab: "Laboratório de Mídia Própria",
    step1: "1. Figma",
    step2: "2. Preset",
    step3: "3. Preview",
    connectFigma: "Conectar com Figma",
    figmaPlaceholder: "https://www.figma.com/file/...",
    connectButton: "Conectar Arquivo",
    connecting: "Conectando...",
    figmaInfo: "Procuramos automaticamente o bloco com o nome \"CONTADOR\" para extrair as dimensões e a paleta de cores exata.",
    selectPreset: "Selecionar Preset",
    presetSub: "Escolha um estilo base ou personalize o seu.",
    connectedSuccess: "Conectado com sucesso",
    fineAdjustments: "Ajustes Finos",
    background: "Fundo",
    text: "Texto",
    accent: "Acento",
    width: "Largura",
    height: "Altura",
    backToFigma: "← Voltar ao Figma",
    generatePreview: "Gerar Pré-visualização →",
    days: "Dias",
    hours: "Horas",
    minutes: "Min",
    seconds: "Seg",
    expired: "Oferta finalizada!",
    copiar: "Copiar",
    copiado: "Copiado",
    previewTitle: "Pré-visualização",
    previewSub: "Assim será o seu cronômetro no e-mail.",
    getTheCode: "Obter o Código",
    getTheCodeSub: "Copie e integre o código na sua plataforma de e-mail.",
    ampCode: "Código AMP (Interativo)",
    gifCode: "Código GIF (Fallback)",
    fullCode: "Código Completo (Recomendado)",
    copyCode: "Copiar Código",
    backToPreset: "← Voltar aos Presets",
    savePreset: "Salvar como Preset",
    presetName: "Nome do preset...",
    save: "Salvar",
    cancel: "Cancelar",
    endDate: "Data de Término",
    codeBlockDesc: "Este código usa uma imagem GIF dinâmica. É o método mais robusto e compatível com todos os clientes de e-mail (Gmail, Outlook, Emblue, etc.). Ele se atualiza automaticamente toda vez que o usuário abre o e-mail.",
    ampWarning: "IMPORTANTE: O código AMP só funciona no Gmail e Yahoo. Se você usa o Emblue ou outros clientes, verá etiquetas como {{d}}. Para máxima compatibilidade, use sempre o 'Código Recomendado' (GIF) acima.",
    lightMode: "Modo Claro",
    darkMode: "Modo Escuro"
  },
  en: {
    title: "Email Timer Generator",
    ownedMediaLab: "Owned Media Lab",
    step1: "1. Figma",
    step2: "2. Preset",
    step3: "3. Preview",
    connectFigma: "Connect with Figma",
    figmaPlaceholder: "https://www.figma.com/file/...",
    connectButton: "Connect File",
    connecting: "Connecting...",
    figmaInfo: "We automatically look for the block named \"CONTADOR\" to extract dimensions and the exact color palette.",
    selectPreset: "Select Preset",
    presetSub: "Choose a base style or customize your own.",
    connectedSuccess: "Connected successfully",
    fineAdjustments: "Fine Adjustments",
    background: "Background",
    text: "Text",
    accent: "Accent",
    width: "Width",
    height: "Height",
    backToFigma: "← Back to Figma",
    generatePreview: "Generate Preview →",
    days: "Days",
    hours: "Hours",
    minutes: "Min",
    seconds: "Sec",
    expired: "Offer ended!",
    copiar: "Copy",
    copiado: "Copied",
    previewTitle: "Preview",
    previewSub: "This is how your timer will look in the email.",
    getTheCode: "Get the Code",
    getTheCodeSub: "Copy and integrate the code into your email platform.",
    ampCode: "AMP Code (Interactive)",
    gifCode: "GIF Code (Fallback)",
    fullCode: "Full Code (Recommended)",
    copyCode: "Copy Code",
    backToPreset: "← Back to Presets",
    savePreset: "Save as Preset",
    presetName: "Preset name...",
    save: "Save",
    cancel: "Cancel",
    endDate: "End Date",
    codeBlockDesc: "This code uses a dynamic GIF image. It is the most robust and compatible method for all email clients (Gmail, Outlook, Emblue, etc.). It updates automatically every time the user opens the email.",
    ampWarning: "IMPORTANT: AMP code only works in Gmail and Yahoo. If you use Emblue or other clients, you will see tags like {{d}}. For maximum compatibility, always use the 'Recommended Code' (GIF) above.",
    lightMode: "Light Mode",
    darkMode: "Dark Mode"
  }
};

const LanguageSelector = ({ 
  currentLangCode, 
  onSelect 
}: { 
  currentLangCode: LanguageCode; 
  onSelect: (code: LanguageCode) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const currentLang = LANGUAGES.find(l => l.code === currentLangCode) || LANGUAGES[0];

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-honest-white border border-mentor-black/10 hover:border-mentor-black/30 transition-all text-[10px] font-bold uppercase tracking-wider"
      >
        <span>{currentLang.flag}</span>
        <span>{currentLang.name}</span>
        <ChevronDown className={cn("h-3 w-3 transition-transform", isOpen && "rotate-180")} />
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute right-0 mt-2 w-40 bg-honest-white border border-mentor-black/10 rounded-xl shadow-xl overflow-hidden z-50"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  onSelect(lang.code);
                  setIsOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider hover:bg-mentor-black/5 transition-colors text-left",
                  currentLangCode === lang.code && "bg-mentor-black/5 text-visionary-red"
                )}
              >
                <span>{lang.flag}</span>
                <span>{lang.name}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTool, setActiveTool] = useState('timer');
  const [language, setLanguage] = useState<LanguageCode>('es');
  const [currentStep, setCurrentStep] = useState<Step>('figma');
  const [figmaUrl, setFigmaUrl] = useState('');
  const [isConnectingFigma, setIsConnectingFigma] = useState(false);
  const [figmaData, setFigmaData] = useState<{ name: string; lastEdited: string } | null>(null);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('dark-mode');
    return saved ? JSON.parse(saved) : false;
  });

  useEffect(() => {
    localStorage.setItem('dark-mode', JSON.stringify(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const t = TRANSLATIONS[language];

  const [config, setConfig] = useState<TimerConfig>({
    endDate: format(addDays(new Date(), 3), "yyyy-MM-dd'T'23:59:59"),
    bgColor: '#1a1a2e',
    textColor: '#ffffff',
    accentColor: '#e94560',
    width: 600,
    height: 150,
    showLabels: true,
    expiredText: t.expired,
  });

  // Update expired text when language changes
  useEffect(() => {
    setConfig(prev => ({ ...prev, expiredText: TRANSLATIONS[language].expired }));
  }, [language]);

  const [presets, setPresets] = useState<Preset[]>(() => {
    const saved = localStorage.getItem('timer-presets');
    return saved ? JSON.parse(saved) : DEFAULT_PRESETS;
  });

  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [newPresetName, setNewPresetName] = useState('');
  const [isAddingPreset, setIsAddingPreset] = useState(false);

  useEffect(() => {
    localStorage.setItem('timer-presets', JSON.stringify(presets));
  }, [presets]);

  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: false });

  // Update live preview countdown
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date().getTime();
      const end = new Date(config.endDate).getTime();
      const diff = Math.max(0, end - now);

      if (diff === 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
      } else {
        const totalSeconds = Math.floor(diff / 1000);
        setTimeLeft({
          days: Math.floor(totalSeconds / 86400),
          hours: Math.floor((totalSeconds % 86400) / 3600),
          minutes: Math.floor((totalSeconds % 3600) / 60),
          seconds: totalSeconds % 60,
          expired: false
        });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [config.endDate]);

  const handleConnectFigma = async () => {
    if (!figmaUrl.includes('figma.com')) return;
    
    setIsConnectingFigma(true);
    setFigmaData(null);

    try {
      const response = await fetch('/api/figma/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: figmaUrl })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Error al conectar con Figma');
      }

      setFigmaData({
        name: data.name,
        lastEdited: data.lastEdited
      });

      // Update config with real values from Figma
      setConfig(prev => ({
        ...prev,
        width: data.width || prev.width,
        height: data.height || prev.height,
        bgColor: data.bgColor || prev.bgColor,
        textColor: data.textColor || prev.textColor,
        accentColor: data.accentColor || prev.accentColor
      }));

      if (data.workaroundUsed) {
        toast.warning(`No se encontró un nodo llamado "CONTADOR", se utilizó "${data.nodeName}" como alternativa.`);
      } else {
        toast.success('Figma conectado correctamente');
      }

      setCurrentStep('preset');
    } catch (error: any) {
      console.error('Error connecting to Figma:', error.message);
      toast.error(error.message);
    } finally {
      setIsConnectingFigma(false);
    }
  };

  const handleApplyPreset = (preset: Preset) => {
    setConfig(prev => ({
      ...prev,
      bgColor: preset.bgColor,
      textColor: preset.textColor,
      accentColor: preset.accentColor,
    }));
  };

  const handleSaveCurrentAsPreset = () => {
    if (!newPresetName.trim()) return;
    const newPreset: Preset = {
      id: crypto.randomUUID(),
      name: newPresetName,
      bgColor: config.bgColor,
      textColor: config.textColor,
      accentColor: config.accentColor,
    };
    setPresets(prev => [...prev, newPreset]);
    setNewPresetName('');
    setIsAddingPreset(false);
    toast.success('Preset guardado correctamente');
  };

  const handleDeletePreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPresets(prev => prev.filter(p => p.id !== id));
  };

  const handleRenamePreset = (id: string, newName: string) => {
    setPresets(prev => prev.map(p => p.id === id ? { ...p, name: newName } : p));
    setEditingPresetId(null);
  };

  const isCurrentConfigPreset = (preset: Preset) => {
    return preset.bgColor === config.bgColor && 
           preset.textColor === config.textColor && 
           preset.accentColor === config.accentColor;
  };

  const timerUrl = useMemo(() => {
    // Prioritize shared URL for external access (emails), then dev URL, then current origin
    const baseUrl = process.env.SHARED_APP_URL || process.env.APP_URL || window.location.origin;
    const params = new URLSearchParams({
      end: config.endDate,
      bg: config.bgColor.replace('#', ''),
      fg: config.textColor.replace('#', ''),
      accent: config.accentColor.replace('#', ''),
      width: config.width.toString(),
      height: config.height.toString(),
      label: config.showLabels.toString(),
      expired: config.expiredText,
      daysLabel: t.days,
      hoursLabel: t.hours,
      minutesLabel: t.minutes,
      secondsLabel: t.seconds,
      v: Date.now().toString() // Cache busting
    });
    const url = `${baseUrl}/api/timer.gif?${params.toString()}`;
    console.log('[Timer] Generated URL:', url);
    return url;
  }, [config, t]);

  const gifCode = `
<table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" bgcolor="${config.bgColor}" style="background-color:${config.bgColor}; width:${config.width}px;">
  <tr>
    <td align="center" bgcolor="${config.bgColor}" style="background-color:${config.bgColor};">
      <img src="${timerUrl}" alt="Countdown Timer" width="${config.width}" height="${config.height}" border="0" style="display:block; width:${config.width}px; height:${config.height}px; border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic;" />
    </td>
  </tr>
</table>`.trim();

  const ampCode = `
<amp-date-countdown
  end-date="${config.endDate}"
  biggest-unit="DAYS"
  locale="${language}"
  layout="responsive"
  width="${config.width}"
  height="${config.height}">
  <template type="amp-mustache">
    <table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:${config.bgColor}; border-radius:8px; width:100%; max-width:${config.width}px;">
      <tr>
        <td align="center" style="padding: 20px;">
          <table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td align="center" style="background-color:rgba(0,0,0,0.1); border-top:3px solid ${config.accentColor}; padding:10px; min-width:60px; border-radius:4px;">
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:32px; font-weight:bold; line-height:1;">{{d}}</font>
                <br/>
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:10px; opacity:0.6; text-transform:uppercase; line-height:1;">${t.days}</font>
              </td>
              <td width="10" align="center" style="color:${config.accentColor}; font-family:Arial, sans-serif; font-size:24px; font-weight:bold; padding:0 5px;">:</td>
              <td align="center" style="background-color:rgba(0,0,0,0.1); border-top:3px solid ${config.accentColor}; padding:10px; min-width:60px; border-radius:4px;">
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:32px; font-weight:bold; line-height:1;">{{hh}}</font>
                <br/>
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:10px; opacity:0.6; text-transform:uppercase; line-height:1;">${t.hours}</font>
              </td>
              <td width="10" align="center" style="color:${config.accentColor}; font-family:Arial, sans-serif; font-size:24px; font-weight:bold; padding:0 5px;">:</td>
              <td align="center" style="background-color:rgba(0,0,0,0.1); border-top:3px solid ${config.accentColor}; padding:10px; min-width:60px; border-radius:4px;">
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:32px; font-weight:bold; line-height:1;">{{mm}}</font>
                <br/>
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:10px; opacity:0.6; text-transform:uppercase; line-height:1;">${t.minutes}</font>
              </td>
              <td width="10" align="center" style="color:${config.accentColor}; font-family:Arial, sans-serif; font-size:24px; font-weight:bold; padding:0 5px;">:</td>
              <td align="center" style="background-color:rgba(0,0,0,0.1); border-top:3px solid ${config.accentColor}; padding:10px; min-width:60px; border-radius:4px;">
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:32px; font-weight:bold; line-height:1;">{{ss}}</font>
                <br/>
                <font face="Arial, sans-serif" color="${config.textColor}" style="font-size:10px; opacity:0.6; text-transform:uppercase; line-height:1;">${t.seconds}</font>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </template>
  <div fallback>
    ${gifCode}
  </div>
</amp-date-countdown>`.trim();

  const fullEmailCode = gifCode;

  const ampWrapper = `
<table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
  <tr>
    <td align="center">
      ${ampCode}
    </td>
  </tr>
</table>`.trim();

  return (
    <div className="min-h-screen bg-honest-white text-mentor-black font-sans selection:bg-mentor-black selection:text-honest-white flex">
      <Toaster position="top-right" richColors />
      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-72 bg-honest-white border-r border-mentor-black/10 transition-transform duration-300 lg:relative lg:translate-x-0",
        !isSidebarOpen && "-translate-x-full"
      )}>
        <div className="h-full flex flex-col">
          <div className="p-6 border-b border-mentor-black/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-mentor-black p-2 rounded-lg shadow-[4px_4px_0px_0px_theme(colors.shadow-base)]">
                <Layout className="h-5 w-5 text-honest-white" />
              </div>
              <span className="text-lg font-serif font-bold tracking-tight">{t.ownedMediaLab}</span>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden">
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 p-4 flex flex-col gap-2">
            <button 
              onClick={() => setActiveTool('timer')}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group",
                activeTool === 'timer' 
                  ? "bg-mentor-black text-honest-white shadow-lg" 
                  : "hover:bg-mentor-black/5 text-mentor-black/60"
              )}
            >
              <Clock className={cn("h-4 w-4", activeTool === 'timer' ? "text-visionary-red" : "group-hover:text-mentor-black")} />
              <span className="text-[11px] font-bold uppercase tracking-widest">Email Timer Generator</span>
            </button>
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-mentor-black/10 px-6 py-4 flex items-center justify-between bg-honest-white/80 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className={cn("lg:hidden p-2 rounded-lg hover:bg-mentor-black/5", isSidebarOpen && "hidden")}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3">
              <div className="bg-mentor-black/5 p-2 rounded lg:hidden">
                <Clock className="h-5 w-5 text-mentor-black" />
              </div>
              <div>
                <h1 className="text-xl font-serif font-medium tracking-tight">{t.title}</h1>
              </div>
            </div>
          </div>

          {/* Step Indicator */}
          <nav className="hidden xl:flex items-center gap-6">
            {[
              { id: 'figma', label: t.step1, icon: ExternalLink },
              { id: 'preset', label: t.step2, icon: Palette },
              { id: 'preview', label: t.step3, icon: ImageIcon },
            ].map((step, i) => (
              <div key={step.id} className="flex items-center gap-3">
                <div className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all",
                  currentStep === step.id 
                    ? "bg-mentor-black border-mentor-black text-honest-white shadow-md" 
                    : "bg-honest-white border-mentor-black/10 text-mentor-black/40"
                )}>
                  <step.icon className="h-3 w-3" />
                  <span className="text-[9px] font-bold uppercase tracking-wider">{step.label}</span>
                </div>
                {i < 2 && <ChevronRight className="h-3 w-3 text-mentor-black/10" />}
              </div>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <LanguageSelector currentLangCode={language} onSelect={setLanguage} />
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-full hover:bg-mentor-black/5 text-mentor-black/40 transition-colors"
              title={isDarkMode ? t.lightMode : t.darkMode}
            >
              {isDarkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8">
        <AnimatePresence mode="wait">
          {currentStep === 'figma' && (
            <motion.div 
              key="figma"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-2xl bg-honest-white rounded-3xl border-2 border-mentor-black shadow-[16px_16px_0px_0px_theme(colors.shadow-base)] p-12 flex flex-col gap-8"
            >
              <div className="text-center flex flex-col gap-2">
                <div className="mx-auto h-16 w-16 bg-honest-white border-2 border-mentor-black/5 rounded-2xl flex items-center justify-center mb-4">
                  <ExternalLink className="h-8 w-8 text-mentor-black" />
                </div>
                <h2 className="text-4xl font-serif font-medium tracking-tight">{t.connectFigma}</h2>
                <p className="text-mentor-black/60 text-sm">{t.figmaPlaceholder}</p>
              </div>

              <div className="flex flex-col gap-4">
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="https://www.figma.com/file/..."
                    value={figmaUrl}
                    onChange={(e) => setFigmaUrl(e.target.value)}
                    className="w-full h-14 rounded-xl border-2 border-mentor-black/10 bg-honest-white px-6 text-sm font-medium focus:border-visionary-red focus:outline-none transition-all"
                  />
                  {isConnectingFigma && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                      <div className="h-5 w-5 border-2 border-visionary-red border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                
                <button 
                  onClick={handleConnectFigma}
                  disabled={!figmaUrl.includes('figma.com') || isConnectingFigma}
                  className="w-full h-14 rounded-xl bg-visionary-red text-mentor-black font-bold uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:hover:scale-100"
                >
                  {isConnectingFigma ? t.connecting : t.connectButton}
                </button>
              </div>

              <div className="flex items-center gap-4 p-4 rounded-xl bg-mentor-black/5 border border-mentor-black/5">
                <Info className="h-5 w-5 text-mentor-black/40" />
                <p className="text-[11px] text-mentor-black/60 leading-relaxed">
                  {t.figmaInfo}
                </p>
              </div>
            </motion.div>
          )}

          {currentStep === 'preset' && (
            <motion.div 
              key="preset"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-8"
            >
              <div className="bg-honest-white rounded-3xl border-2 border-mentor-black shadow-[16px_16px_0px_0px_theme(colors.shadow-base)] p-8 flex flex-col gap-8">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-4xl font-serif font-medium tracking-tight">{t.selectPreset}</h2>
                    <p className="text-mentor-black/60 text-xs">{t.presetSub}</p>
                  </div>
                  {figmaData && (
                    <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-visionary-red/10 border border-visionary-red/20">
                      <div className="h-2 w-2 rounded-full bg-visionary-red" />
                      <div className="text-left">
                        <p className="text-[10px] font-bold uppercase text-visionary-red">{figmaData.name}</p>
                        <p className="text-[9px] text-visionary-red/70">{t.connectedSuccess}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {presets.map((preset) => (
                    <div 
                      key={preset.id}
                      onClick={() => handleApplyPreset(preset)}
                      className={cn(
                        "group relative flex flex-col gap-4 p-6 rounded-2xl border-2 transition-all text-left cursor-pointer",
                        isCurrentConfigPreset(preset)
                          ? "bg-honest-white border-mentor-black shadow-[8px_8px_0px_0px_theme(colors.shadow-base)]" 
                          : "bg-honest-white border-mentor-black/10 hover:border-mentor-black/30"
                      )}
                      style={isCurrentConfigPreset(preset) ? { borderColor: preset.accentColor, boxShadow: `8px 8px 0px 0px ${preset.accentColor}` } : {}}
                    >
                      <div className="flex items-center justify-between">
                        {editingPresetId === preset.id ? (
                          <input 
                            autoFocus
                            className="text-sm font-bold uppercase tracking-tight bg-transparent border-b border-mentor-black focus:outline-none w-full mr-4"
                            value={preset.name}
                            onChange={(e) => handleRenamePreset(preset.id, e.target.value)}
                            onBlur={() => setEditingPresetId(null)}
                            onClick={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <span className="text-sm font-bold uppercase tracking-tight">{preset.name}</span>
                        )}
                        
                        <div className="flex items-center gap-2">
                          <div className="flex gap-1">
                            <div className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: preset.bgColor }} />
                            <div className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: preset.textColor }} />
                            <div className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: preset.accentColor }} />
                          </div>
                          
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={(e) => { e.stopPropagation(); setEditingPresetId(preset.id); }}
                              className="p-1.5 rounded-lg hover:bg-mentor-black/5 text-mentor-black/40 transition-colors"
                            >
                              <Edit2 className="h-3 w-3" />
                            </button>
                            <button 
                              onClick={(e) => handleDeletePreset(preset.id, e)}
                              className="p-1.5 rounded-lg hover:bg-visionary-red/10 text-visionary-red transition-colors"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                      
                      <div className="h-12 w-full rounded-lg flex items-center justify-center gap-2" style={{ backgroundColor: preset.bgColor }}>
                        <div className="h-6 w-8 rounded bg-mentor-black/10" />
                        <span className="text-xs font-bold" style={{ color: preset.accentColor }}>:</span>
                        <div className="h-6 w-8 rounded bg-mentor-black/10" />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-auto flex justify-between items-center pt-8 border-t border-mentor-black/5">
                  <button 
                    onClick={() => setCurrentStep('figma')}
                    className="text-xs font-bold uppercase tracking-widest text-mentor-black/40 hover:text-mentor-black transition-colors"
                  >
                    {t.backToFigma}
                  </button>
                  <button 
                    onClick={() => setCurrentStep('preview')}
                    className="px-8 h-12 rounded-xl bg-visionary-red text-mentor-black font-bold uppercase tracking-widest hover:scale-105 active:scale-95 transition-all"
                  >
                    {t.generatePreview}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-6">
                <div className="bg-honest-white rounded-3xl border-2 border-mentor-black p-6 flex flex-col gap-6">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    <h3 className="text-xs font-bold uppercase tracking-widest">{t.fineAdjustments}</h3>
                  </div>
                  
                  <div className="flex flex-col gap-4">
                    <ColorInput 
                      label={t.background} 
                      value={config.bgColor} 
                      onChange={(val) => setConfig(prev => ({ ...prev, bgColor: val }))} 
                    />
                    <ColorInput 
                      label={t.text} 
                      value={config.textColor} 
                      onChange={(val) => setConfig(prev => ({ ...prev, textColor: val }))} 
                    />
                    <ColorInput 
                      label={t.accent} 
                      value={config.accentColor} 
                      onChange={(val) => setConfig(prev => ({ ...prev, accentColor: val }))} 
                    />
                  </div>

                  <div className="flex flex-col gap-2 p-3 rounded-xl bg-mentor-black/5 border border-mentor-black/5">
                    <div className="flex items-center gap-2">
                      <CalendarIcon className="h-3 w-3 text-mentor-black/30" />
                      <span className="text-[9px] font-bold uppercase tracking-widest text-mentor-black/50">{t.endDate}</span>
                    </div>
                    <input 
                      type="datetime-local" 
                      value={config.endDate.substring(0, 16)}
                      onChange={(e) => setConfig(prev => ({ ...prev, endDate: e.target.value + ':00' }))}
                      className="w-full bg-transparent text-sm font-black focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2 p-3 rounded-xl bg-mentor-black/5 border border-mentor-black/5">
                      <div className="flex items-center gap-2">
                        <Ruler className="h-3 w-3 text-mentor-black/30" />
                        <span className="text-[9px] font-bold uppercase tracking-widest text-mentor-black/50">{t.width}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input 
                          type="number" 
                          value={config.width}
                          onChange={(e) => setConfig(prev => ({ ...prev, width: parseInt(e.target.value) || 0 }))}
                          className="w-full bg-transparent text-sm font-black focus:outline-none"
                        />
                        <span className="text-[10px] font-mono text-mentor-black/30">px</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 p-3 rounded-xl bg-mentor-black/5 border border-mentor-black/5">
                      <div className="flex items-center gap-2">
                        <Maximize className="h-3 w-3 text-mentor-black/30" />
                        <span className="text-[9px] font-bold uppercase tracking-widest text-mentor-black/50">{t.height}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input 
                          type="number" 
                          value={config.height}
                          onChange={(e) => setConfig(prev => ({ ...prev, height: parseInt(e.target.value) || 0 }))}
                          className="w-full bg-transparent text-sm font-black focus:outline-none"
                        />
                        <span className="text-[10px] font-mono text-mentor-black/30">px</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-mentor-black/5">
                    {isAddingPreset ? (
                      <div className="flex flex-col gap-3">
                        <input 
                          autoFocus
                          placeholder={t.presetName}
                          className="w-full h-10 rounded-lg border border-mentor-black/10 px-3 text-xs font-bold uppercase tracking-tight focus:border-mentor-black focus:outline-none"
                          value={newPresetName}
                          onChange={(e) => setNewPresetName(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <button 
                            onClick={handleSaveCurrentAsPreset}
                            className="flex-1 h-10 rounded-lg bg-mentor-black text-honest-white text-[10px] font-bold uppercase tracking-widest"
                          >
                            {t.save}
                          </button>
                          <button 
                            onClick={() => setIsAddingPreset(false)}
                            className="h-10 px-3 rounded-lg border border-mentor-black/10 text-mentor-black/30"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button 
                        onClick={() => setIsAddingPreset(true)}
                        className="w-full h-10 rounded-lg border-2 border-dashed border-mentor-black/10 text-mentor-black/30 hover:border-mentor-black hover:text-mentor-black transition-all flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t.savePreset}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {currentStep === 'preview' && (
            <motion.div 
              key="preview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-5xl flex flex-col gap-8"
            >
              {/* Preview Card */}
              <div className="bg-honest-white rounded-3xl border-2 border-mentor-black shadow-[16px_16px_0px_0px_theme(colors.shadow-base)] p-8 flex flex-col gap-8">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-4xl font-serif font-medium tracking-tight">{t.previewTitle}</h2>
                    <p className="text-mentor-black/60 text-xs">{t.previewSub}</p>
                  </div>
                  <button 
                    onClick={() => setCurrentStep('preset')}
                    className="text-xs font-bold uppercase tracking-widest text-mentor-black/40 hover:text-mentor-black transition-colors"
                  >
                    {t.backToPreset}
                  </button>
                </div>

                <div 
                  className="mx-auto rounded-2xl border-2 border-mentor-black overflow-hidden flex items-center justify-center"
                  style={{ 
                    backgroundColor: config.bgColor, 
                    width: config.width, 
                    height: config.height,
                    maxWidth: '100%',
                    position: 'relative'
                  }}
                >
                  <div className="flex h-full w-full items-center justify-center p-1">
                    {timeLeft.expired ? (
                      <h3 className="font-bold text-center" style={{ color: config.textColor, fontSize: `${Math.max(16, config.height * 0.2)}px` }}>{config.expiredText}</h3>
                    ) : (
                      <div 
                        className="grid grid-cols-4 w-full h-full items-center"
                        style={{ 
                          padding: `${config.height * 0.05}px`,
                          columnGap: `${config.width * 0.02}px`
                        }}
                      >
                        {[
                          { val: timeLeft.days, label: t.days },
                          { val: timeLeft.hours, label: t.hours },
                          { val: timeLeft.minutes, label: t.minutes },
                          { val: timeLeft.seconds, label: t.seconds }
                        ].map((unit, i) => (
                          <div key={unit.label} className="flex flex-col items-center justify-center h-full min-w-0 relative">
                            <div className="relative w-full flex flex-col items-center">
                              <div className="absolute -top-1 left-0 right-0 h-1 rounded-t opacity-50" style={{ backgroundColor: config.accentColor }} />
                              <div 
                                className="bg-mentor-black/5 rounded-lg w-full flex items-center justify-center backdrop-blur-sm"
                                style={{ 
                                  padding: `${config.height * 0.05}px 0`,
                                  minHeight: `${config.height * 0.45}px`
                                }}
                              >
                                <span 
                                  className="font-bold font-mono tabular-nums tracking-tighter leading-none" 
                                  style={{ 
                                    color: config.textColor,
                                    fontSize: `${Math.min(config.height * 0.45, (config.width / 4) * 0.65)}px`
                                  }}
                                >
                                  {String(unit.val).padStart(2, '0')}
                                </span>
                              </div>
                            </div>
                            {config.showLabels && (
                              <span 
                                className="mt-1 font-black uppercase tracking-widest opacity-60 text-center truncate w-full" 
                                style={{ 
                                  color: config.textColor,
                                  fontSize: `${Math.max(7, config.height * 0.1)}px`
                                }}
                              >
                                {unit.label}
                              </span>
                            )}
                            
                            {/* Separator inside the grid cell to avoid pushing columns */}
                            {i < 3 && (
                              <span 
                                className="absolute -right-[15%] top-1/2 -translate-y-1/2 font-bold opacity-20" 
                                style={{ 
                                  color: config.accentColor,
                                  fontSize: `${Math.max(10, config.height * 0.2)}px`,
                                  transform: `translateY(${config.showLabels ? '-20%' : '-50%'})`
                                }}
                              >
                                :
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* GIF Preview Section */}
                <div className="mt-8 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                      <h3 className="text-xs font-black uppercase tracking-widest text-mentor-black/50">Vista Previa del GIF Real</h3>
                    </div>
                    <span className="text-[10px] font-bold text-mentor-black/30 italic">Este es el archivo que verán tus clientes</span>
                  </div>
                  
                  <div className="relative rounded-2xl border-2 border-dashed border-mentor-black/10 p-4 bg-mentor-black/5 flex flex-col items-center justify-center min-h-[200px]">
                    <img 
                      src={timerUrl} 
                      alt="GIF Preview" 
                      className="max-w-full h-auto rounded-lg shadow-2xl"
                      referrerPolicy="no-referrer"
                      onLoad={() => console.log('[Timer] GIF loaded successfully in preview')}
                      onError={(e) => {
                        console.error('[Timer] GIF failed to load in preview:', e);
                        toast.error('Error al cargar la vista previa del GIF. Verifica la conexión.');
                      }}
                    />
                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-mentor-black/40">
                        <Info className="h-3 w-3" />
                        <span>Si no ves el GIF aquí, revisa que la fecha no haya expirado o que el servidor esté activo.</span>
                      </div>
                      <a 
                        href={timerUrl} 
                        download="countdown.gif"
                        className="px-3 py-1.5 rounded-lg bg-mentor-black text-honest-white text-[10px] font-black uppercase tracking-widest hover:bg-mentor-black/80 transition-colors flex items-center gap-2"
                      >
                        <Download className="h-3 w-3" />
                        Descargar GIF
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-6">
                  <div className="p-6 rounded-2xl bg-mentor-black text-honest-white border-2 border-mentor-black shadow-[8px_8px_0px_0px_theme(colors.shadow-base)]">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Mail className="h-5 w-5 text-honest-white/40" />
                        <h3 className="text-sm font-bold uppercase tracking-widest">{t.getTheCode}</h3>
                      </div>
                      <div className="flex items-center gap-2 px-2 py-1 rounded bg-honest-white/10 text-[9px] font-mono uppercase tracking-widest">
                        <div className="h-1.5 w-1.5 rounded-full bg-visionary-red" />
                        {t.getTheCodeSub}
                      </div>
                    </div>
                  <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-honest-white/40" />
                          <h3 className="text-sm font-bold uppercase tracking-widest">{t.fullCode}</h3>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 text-[8px] font-black uppercase tracking-tighter">Recomendado</span>
                      </div>
                      <CodeBlock title={t.gifCode} icon={ImageIcon} code={fullEmailCode} variant="dark" t={t} />
                      <div className="p-4 rounded-xl bg-mentor-black/20 border border-mentor-black/10">
                        <p className="text-[10px] text-honest-white/50 leading-relaxed italic">
                          {t.codeBlockDesc}
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-mentor-black/20">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-visionary-red" />
                          <h3 className="text-sm font-bold uppercase tracking-widest">{t.ampCode}</h3>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-mentor-black/10 text-mentor-black/40 text-[8px] font-black uppercase tracking-tighter">Avanzado</span>
                      </div>
                      <CodeBlock title={t.ampCode} icon={Zap} code={ampWrapper} t={t} />
                      <div className="mt-4 p-4 rounded-xl bg-visionary-red/5 border border-visionary-red/10">
                        <p className="text-[10px] text-visionary-red font-medium leading-relaxed">
                          {t.ampWarning}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      </div>
    </div>
  );
}

// Маппинг значков для разных типов блоков (по первой цифре заголовка)
const blockIconMap = {
    "1": "fa-trademark",
    "2": "fa-gem",
    "3": "fa-pen-ruler",
    "4": "fa-hashtag",
    "5": "fa-bullhorn",
    "6": "fa-magnifying-glass-chart"
};

// Функция для вывода toast-уведомлений
function showToast(message = "Скопировано в буфер!") {
    const toast = document.getElementById('toastMessage');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 300);
    }, 2000);
}

// Универсальная функция копирования
window.copyCardContent = function(btnElement) {
    const card = btnElement.closest('.result-card');
    if (!card) return;
    // Получаем весь текст из контента + заголовок, но без кнопок
    const titleElem = card.querySelector('.card-title');
    const contentElem = card.querySelector('.card-content');
    let copyText = "";
    if (titleElem) copyText += titleElem.innerText.trim() + "\n\n";
    if (contentElem) {
        // Получаем текст, удаляем лишние пробелы
        copyText += contentElem.innerText.trim();
    }
    navigator.clipboard.writeText(copyText).then(() => {
        // Визуальная обратная связь на иконке
        const icon = btnElement.querySelector('i');
        const originalClass = icon.className;
        icon.className = "fa-regular fa-check-circle";
        icon.style.color = "#10b981";
        setTimeout(() => {
            icon.className = originalClass;
            icon.style.color = "";
        }, 1200);
        showToast("Контент скопирован!");
    }).catch(() => showToast("Ошибка копирования"));
};

// Функция генерации запроса на бэкенд
async function generateMarketingContent(productPrompt) {
    const response = await fetch('000', { //тут вообще мой сервер был 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: productPrompt })
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Ошибка сервера");
    }
    const data = await response.json();
    return data.reply;
}

function parseSectionsFromAI(replyText) {
    // Ищем строки, начинающиеся с "### " или "###"
    const rawBlocks = replyText.split(/\n###\s*/);
    const blocks = [];
    for (let block of rawBlocks) {
        block = block.trim();
        if (!block) continue;
        blocks.push(block);
    }
    return blocks;
}

function detectIconFromTitle(titleText) {
    const firstChar = titleText.trim().charAt(0);
    if (firstChar >= '1' && firstChar <= '6') {
        return blockIconMap[firstChar] || "fa-file-lines";
    }
    if (titleText.toLowerCase().includes("название") || titleText.toLowerCase().includes("слоган")) return "fa-trademark";
    if (titleText.toLowerCase().includes("торговое предложение") || titleText.toLowerCase().includes("утп")) return "fa-gem";
    if (titleText.toLowerCase().includes("подробное описание")) return "fa-pen-ruler";
    if (titleText.toLowerCase().includes("соцсет") || titleText.toLowerCase().includes("пост")) return "fa-hashtag";
    if (titleText.toLowerCase().includes("реклам") || titleText.toLowerCase().includes("объявление")) return "fa-bullhorn";
    if (titleText.toLowerCase().includes("seo") || titleText.toLowerCase().includes("оптимизац")) return "fa-magnifying-glass-chart";
    return "fa-lightbulb";
}

// Рендеринг карточек в сетку
function renderResultCards(sections, gridElement) {
    gridElement.innerHTML = '';
    let cardCount = 0;
    for (let section of sections) {
        const lines = section.split('\n');
        let title = lines[0].trim();
        // Убираем возможные символы "###" в начале (на всякий случай)
        title = title.replace(/^###\s*/, '').trim();
        let content = lines.slice(1).join('\n').trim();
        if (!content) content = "—";
        
        // Определим иконку
        const iconClass = detectIconFromTitle(title);
        
        const card = document.createElement('div');
        card.className = 'result-card';
        card.setAttribute('data-card-id', cardCount);
        card.innerHTML = `
            <button class="copy-btn" onclick="copyCardContent(this)" aria-label="Копировать блок">
                <i class="fa-regular fa-copy"></i>
            </button>
            <div class="card-header">
                <div class="card-icon">
                    <i class="fa-solid ${iconClass}"></i>
                </div>
                <h3 class="card-title">${escapeHtml(title)}</h3>
            </div>
            <div class="card-content">
                ${marked.parse(content)}
            </div>
        `;
        gridElement.appendChild(card);
        cardCount++;
    }
    
    // если карточек нет, покажем заглушку
    if (cardCount === 0) {
        gridElement.innerHTML = `<div class="glass-morph" style="grid-column:1/-1; text-align:center; padding:2rem;"><i class="fa-regular fa-face-frown"></i> <strong>Не удалось распарсить блоки.</strong><br>Попробуйте ещё раз или уточните запрос.</div>`;
    }
}

// Помощник для защиты от XSS
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function(c) {
        return c;
    });
}

// Обработчик основной кнопки
document.addEventListener('DOMContentLoaded', () => {
    const generateBtn = document.getElementById('generateButton');
    const promptTextarea = document.getElementById('promptInput');
    const loaderDiv = document.getElementById('loaderOverlay');
    const resultsGrid = document.getElementById('resultsGrid');

    async function handleGenerate() {
        const userPrompt = promptTextarea.value.trim();
        if (!userPrompt) {
            showToast(" Введите описание продукта или услуги");
            promptTextarea.focus();
            return;
        }
        
        // Отключаем кнопку, показываем лоадер
        generateBtn.disabled = true;
        generateBtn.style.opacity = "0.7";
        generateBtn.style.cursor = "wait";
        loaderDiv.classList.remove('hidden');
        resultsGrid.classList.add('hidden');
        resultsGrid.innerHTML = '';
        
        try {
            const rawReply = await generateMarketingContent(userPrompt);
            // Разбиваем на секции по шаблону "### Цифра."
            // Более умный парсинг: разделяем по маркеру "###" + цифра
            let sections = [];
            // Ищем паттерн ### [0-9] 
            const regex = /###\s*(\d+\.\s*[^\n]+)([\s\S]*?)(?=###\s*\d+\.|$)/g;
            let match;
            while ((match = regex.exec(rawReply)) !== null) {
                let titlePart = match[1].trim();
                let bodyPart = match[2].trim();
                sections.push(titlePart + "\n" + bodyPart);
            }
            // Если старый парсинг не сработал (запасной вариант)
            if (sections.length === 0) {
                const fallbackSections = rawReply.split(/###\s+/).filter(s => s.trim().length > 5);
                for (let s of fallbackSections) {
                    sections.push(s.trim());
                }
            }
            
            if (sections.length === 0) {
                // если совсем нет блоков - выведем как одну карточку
                sections = [rawReply];
            }
            renderResultCards(sections, resultsGrid);
            resultsGrid.classList.remove('hidden');
            // Плавный скролл к результатам
            resultsGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (err) {
            console.error(err);
            showToast(`❌ Ошибка: ${err.message || 'Сбой генерации'}`);
            resultsGrid.innerHTML = `<div class="glass-morph" style="grid-column:1/-1; text-align:center; padding:2rem; color:#b91c1c;"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(err.message)}<br>Проверьте соединение или попробуйте позже.</div>`;
            resultsGrid.classList.remove('hidden');
        } finally {
            generateBtn.disabled = false;
            generateBtn.style.opacity = "";
            generateBtn.style.cursor = "";
            loaderDiv.classList.add('hidden');
        }
    }
    
    generateBtn.addEventListener('click', handleGenerate);
    // Энтер в поле textarea (Ctrl+Enter) также триггер
    promptTextarea.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleGenerate();
        }
    });
});
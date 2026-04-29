from flask import Flask, request, jsonify
from flask_cors import CORS  # Добавь это
from openai import OpenAI

app = Flask(__name__)
CORS(app)  # Это разрешит запросы с любых доменов

client = OpenAI(
    api_key="<--тут был мой ключ--> <--а вы вставте свой-->", 
    base_url="https://api.groq.com/openai/v1"
)

# Маршрут /index нам больше не нужен, если фронт отдельно, 
# но можем оставить для проверки
@app.route('/')
def index():
    return jsonify({"message": "API is working"})

@app.route('/generate', methods=['POST'])
def generate():
    data = request.json
    user_input = data.get("prompt")
    
    # Твой системный промпт...
    system_prompt = """Ты — эксперт-копирайтер. Структурируй ответ СТРОГО по этим заголовкам: Твоя задача: на основе краткого описания идеи или продукта создать полный пакет текстового контента для быстрого запуска маркетинга.

Для каждого запроса ты должен генерировать следующие блоки: 
    ### 1. Названия и слоганы: 3 варианта (креативный, строгий, дескриптивный) на Англиском кративные и современные.
    ### 2. Уникальное торговое предложение: в чем главная ценность.
    ### 3. Подробное описание:  подробный текст, раскрывающий боли клиента и их решение.
    ### 4. Контент для соцсетей: - Пост для соцсетей (захватывающий заголовок + призыв к действию). - Текст для рекламного объявления (кратко и емко). - SEO-описание (мета-теги и ключевые слова).
    ### 5. Рекламное объявление
    ### 6. SEO-оптимизация
    Используй Markdown для списков и жирного текста."""

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_input}
            ]
        )
        return jsonify({"reply": response.choices[0].message.content})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
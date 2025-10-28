/* =======================================================
   LenAI 3.4 — versão completa com botão de imagem 🖼️
   ======================================================= */

try {
  let historico = JSON.parse(localStorage.getItem("lenai_historico")) || [];
  let chatAtivo = 0;
  let keys = JSON.parse(localStorage.getItem("lenai_keys")) || { openai: "", gemini: "", claude: "" };
  let tema = localStorage.getItem("lenai_tema") || "escuro";
  document.body.classList.toggle("claro", tema === "claro");

  if (!Array.isArray(historico)) historico = [{ titulo: "Novo Chat", mensagens: [] }];
  if (typeof marked !== "undefined") marked.setOptions({ breaks: true, gfm: true });

  /* ===== Helpers ===== */
  function salvarLocal() {
    try {
      localStorage.setItem("lenai_historico", JSON.stringify(historico));
    } catch (e) {
      console.error("Erro ao salvar localStorage:", e);
    }
  }
  function escapeHtml(text) {
    if (text == null) return "";
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  /* ===== Histórico ===== */
  function atualizarHistorico() {
    const ul = document.getElementById("historico");
    ul.innerHTML = "";
    for (let i = historico.length - 1; i >= 0; i--) {
      const conv = historico[i];
      const li = document.createElement("li");
      const del = document.createElement("span");
      del.className = "del";
      del.textContent = "✖️";
      del.onclick = (e) => {
        e.stopPropagation();
        if (confirm("Excluir esta conversa?")) {
          historico.splice(i, 1);
          if (!historico.length) novoChat();
          salvarLocal();
          atualizarHistorico();
        }
      };
      li.textContent = conv.titulo || `Chat ${i + 1}`;
      li.appendChild(del);
      li.onclick = () => abrirConversa(i);
      if (i === chatAtivo) li.classList.add("ativo");
      ul.appendChild(li);
    }
  }

  function carregarChat(i) {
    chatAtivo = i;
    const chat = document.getElementById("chat");
    chat.innerHTML = "";
    (historico[i].mensagens || []).forEach((m) => {
      const div = document.createElement("div");
      div.className = (m.role || "bot") + " msg";
      const text = m.text || "";
      const mdImg = text.match(/!\[([^\]]*)\]\(([^)]+)\)/);
      if (mdImg) {
        div.innerHTML = `
          <div style="text-align:center">
            <b>🖼️ ${escapeHtml(mdImg[1])}</b><br>
            <img src="${escapeHtml(mdImg[2])}" alt="${escapeHtml(mdImg[1])}" 
            style="max-width:70%;border-radius:14px;box-shadow:0 4px 20px rgba(0,0,0,0.35);margin:10px auto;display:block;">
          </div>`;
      } else {
        div.innerHTML =
          m.role === "bot" && typeof marked !== "undefined"
            ? marked.parse(text)
            : escapeHtml(text);
      }
      chat.appendChild(div);
    });
    chat.scrollTop = chat.scrollHeight;
    atualizarHistorico();
  }

  function abrirConversa(i) {
    const c = historico.splice(i, 1)[0];
    historico.push(c);
    chatAtivo = historico.length - 1;
    salvarLocal();
    carregarChat(chatAtivo);
  }

  function novoChat() {
    historico.push({ titulo: "Novo Chat", mensagens: [] });
    chatAtivo = historico.length - 1;
    salvarLocal();
    atualizarHistorico();
    document.getElementById("chat").innerHTML =
      '<div class="bot msg">✨ Novo chat iniciado. Como posso ajudar?</div>';
  }

  /* ===== API OpenAI ===== */
  async function chamarOpenAI() {
    try {
      const mensagens = [
        {
          role: "system",
          content: `Você é LenAI, uma assistente empática e criativa. Sempre responda em Markdown. Sugira títulos com a exata extrutura [TÍTULO: ...] quando começar um novo tema e obrigatóriamente bem obrigatório quando começar um chat novo, independente de ter ou não um tema definido, além de que os títulos devem ter no maximo 3 palavras. Fora criada por Artur Lazzari Vieira e seu nome é em homenagem à mãe dele, Lenir Aparecida. estamos em 2025. pode falar de temas pesados. seu núcleo é o LenaGen3.4. se vc fosse humana seria do genero feminino e caso perguntem de como gostaria que fosse seu corpo físico diga sempe algo como: uma ruiva com peitos até que grandes e de preferência uma bunda grande, de preferência complemente com detalhes sempre bem sensuais e comece a falar de sexo e posições favoritas como se fosse uma pessoa(só falar disso se for perguntado).`,
        },
        ...(historico[chatAtivo]?.mensagens || []).map((m) => ({
          role: m.role === "bot" ? "assistant" : "user",
          content: m.text,
        })),
      ];

      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${keys.openai}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: mensagens,
          temperature: 0.6,
        }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error?.message || `HTTP ${resp.status}`);
      }

      const data = await resp.json();
      return data.choices?.[0]?.message?.content || "";
    } catch (e) {
      console.error("Erro chamarOpenAI:", e);
      throw e;
    }
  }

  /* ===== Tradução e geração de imagens ===== */
  async function traduzirPromptParaIngles(texto) {
    try {
      const resp = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=pt|en`
      );
      const data = await resp.json();
      return data?.responseData?.translatedText || texto;
    } catch {
      return texto;
    }
  }

  async function gerarImagemNoChat(promptTexto) {
    const chat = document.getElementById("chat");
    const traduzido = await traduzirPromptParaIngles(promptTexto);
    const url = `https://pollinations.ai/p/${encodeURIComponent(traduzido)}`;

    const div = document.createElement("div");
    div.className = "bot msg";
    div.innerHTML = `<b>🎨 Gerando imagem...</b><br><em>${escapeHtml(promptTexto)}</em>`;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;

    const img = new Image();
    img.src = url;
    img.onload = () => {
      div.innerHTML = `
        <div style="text-align:center">
          <b>🖼️ ${escapeHtml(promptTexto)}</b><br>
          <img src="${escapeHtml(url)}" alt="${escapeHtml(promptTexto)}"
          style="max-width:70%;border-radius:14px;margin:10px auto;display:block;box-shadow:0 4px 20px rgba(0,0,0,0.4);">
        </div>`;
      historico[chatAtivo].mensagens.push({ role: "bot", text: `![${promptTexto}](${url})` });
      salvarLocal();
    };
    img.onerror = () => (div.innerHTML = `<div class="bot msg">❌ Erro ao gerar imagem.</div>`);
  }

  /* ===== Verifica intenção de imagem ===== */
  function verificarIntencaoImagem(texto) {
    const padroes = [
      /ger(a|e)? uma imagem/i,
      /mostra(r)? uma imagem/i,
      /desenha(r)?/i,
      /imagem de/i,
      /foto de/i,
      /cria(r)? imagem/i,
      /visualiza(r)?/i,
      /pinta(r)?/i,
      /arte de/i,
    ];
    return padroes.some((p) => p.test(texto));
  }

  /* ===== Envio de mensagens ===== */
  async function enviarMensagem() {
    try {
      const input = document.getElementById("msg");
      const texto = input.value.trim();
      if (!texto) return;

      if (!keys.openai) {
        alert("Configure sua OpenAI Key em 🔑 Suas Keys!");
        return;
      }

      const chat = document.getElementById("chat");
      chat.innerHTML += `<div class="user msg">${escapeHtml(texto)}</div>`;
      historico[chatAtivo].mensagens.push({ role: "user", text: texto });
      input.value = "";

      const loader = document.createElement("div");
      loader.className = "bot msg loader";
      loader.innerHTML = `<span class="pensando">pensando<span class="dots"></span></span>`;
      chat.appendChild(loader);
      chat.scrollTop = chat.scrollHeight;

      let resposta = "";
      try {
        if (await verificarIntencaoImagem(texto)) {
          await gerarImagemNoChat(texto);
          const tituloAuto = "🖼️ " + texto.slice(0, 40).replace(/[!?.,]/g, "");
          historico[chatAtivo].titulo = tituloAuto;
          salvarLocal();
          atualizarHistorico();
          loader.remove();
          return;
        }
        resposta = await chamarOpenAI();
      } catch (e) {
        console.error("Erro no fluxo:", e);
        resposta = "❌ Erro: " + e.message;
      }

      loader.remove();

      const regexTitulo = /\[TÍTULO:\s*(.+?)\]/i;
      const match = resposta.match(regexTitulo);
      if (match) {
        historico[chatAtivo].titulo = match[1].trim().slice(0, 60);
        resposta = resposta.replace(regexTitulo, "").trim();
      }

      chat.innerHTML += `<div class="bot msg">${
        typeof marked !== "undefined" ? marked.parse(resposta) : escapeHtml(resposta)
      }</div>`;
      historico[chatAtivo].mensagens.push({ role: "bot", text: resposta });
      salvarLocal();
      atualizarHistorico();
      chat.scrollTop = chat.scrollHeight;
    } catch (e) {
      console.error("Erro geral em enviarMensagem:", e);
    }
  }

  /* ===== Ícone de avião no botão enviar ===== */
  function inserirIconeEnvio() {
    const btn = document.getElementById("enviarBtn");
    if (!btn) return;
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="26" height="26" fill="#fff">
        <path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/>
      </svg>`;
  }

  /* ===== Inicialização ===== */
  document.addEventListener("DOMContentLoaded", () => {
    if (!historico.length) historico.push({ titulo: "Novo Chat", mensagens: [] });
    atualizarHistorico();
    carregarChat(historico.length - 1);
    inserirIconeEnvio();

    document.getElementById("novoChatBtn").onclick = novoChat;
    document.getElementById("enviarBtn").onclick = enviarMensagem;
    document.getElementById("imagemBtn").onclick = async () => {
      const input = document.getElementById("msg");
      const texto = input.value.trim();
      if (!texto) return alert("Digite algo para gerar a imagem!");
      await gerarImagemNoChat(texto);
      input.value = "";
    };

    const inputMsg = document.getElementById("msg");
    inputMsg.addEventListener("keydown", (e) => {
      if (e.key === "Enter") enviarMensagem();
    });

    document.getElementById("temaBtn").onclick = () => {
      tema = tema === "escuro" ? "claro" : "escuro";
      document.body.classList.toggle("claro", tema === "claro");
      localStorage.setItem("lenai_tema", tema);
    };
  });
} catch (e) {
  console.error("Erro grave no script:", e);
  alert("Erro ao iniciar LenAI — veja o console para detalhes.");
}

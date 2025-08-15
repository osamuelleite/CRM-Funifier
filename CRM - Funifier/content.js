// Verifica se estamos no WhatsApp Web
if (window.location.hostname === 'web.whatsapp.com') {

    // Solicita ao background a injeção do funifier.js
    chrome.runtime.sendMessage({ action: 'injectFunifier' }, (response) => {
        if (response && response.success) {
            console.log('[CRM Extension] Funifier.js injetado!');
            // Aguarda Funifier estar disponível antes de inicializar o painel
            const checkFunifier = setInterval(() => {
                if (typeof Funifier !== 'undefined') {
                    clearInterval(checkFunifier);
                    initCRMPanel();
                }
            }, 100);
        } else {
            console.error('Falha ao injetar Funifier.js');
        }
    });

    function initCRMPanel() {
        // Detecta seleção de contato/conversa no WhatsApp Web
        function getSelectedContact() {
            let contactName = null;
            let contactNumber = null;
            // Busca o nome do contato dentro do header correto
            const nameSpan = document.querySelector('#main header span._ao3e');
            if (nameSpan && nameSpan.textContent) {
                contactName = nameSpan.textContent.trim();
            }
            // Número do contato (apenas números válidos)
            const infoSpans = document.querySelectorAll('#main header span');
            infoSpans.forEach(span => {
                if (span.textContent && /\+?\d{8,}/.test(span.textContent.replace(/\D/g, ''))) {
                    contactNumber = span.textContent;
                }
            });
            if (!contactNumber) {
                const ariaSpan = document.querySelector('#main header span[aria-label*="Número"]');
                if (ariaSpan && ariaSpan.textContent && /\d{8,}/.test(ariaSpan.textContent.replace(/\D/g, ''))) {
                    contactNumber = ariaSpan.textContent;
                }
            }
            if (contactName) {
                return { name: contactName, number: contactNumber || '' };
            }
            return null;
        }

        // Observa mudanças na seleção de conversa
        let lastContact = null;
        function observeContactSelection(options) {
            const observer = new MutationObserver(() => {
                const contact = getSelectedContact();
                if (contact && (!lastContact || contact.name !== lastContact.name || contact.number !== lastContact.number)) {
                    lastContact = contact;
                    showCRMPanel(contact);
                }
            });
            const chatArea = document.querySelector('#app');
            if (chatArea) {
                observer.observe(chatArea, { childList: true, subtree: true });
            }

            // Adiciona listener de clique nos itens da lista de contatos
            function addContactClickListeners() {
                // WhatsApp Web: lista de conversas geralmente tem role="row" ou aria-label
                const contactItems = document.querySelectorAll('[data-testid="cell-frame-container"]');
                contactItems.forEach(item => {
                    item.addEventListener('click', () => {
                        setTimeout(() => {
                            const contact = getSelectedContact();
                            if (contact && (!lastContact || contact.name !== lastContact.name || contact.number !== lastContact.number)) {
                                lastContact = contact;
                                showCRMPanel(contact);
                            }
                        }, 200); // aguarda DOM atualizar
                    });
                });
            }
            // Chama ao iniciar e sempre que o DOM mudar
            addContactClickListeners();
            if (chatArea) {
                observer.observe(chatArea, { childList: true, subtree: true });
                // Reaplica listeners quando o DOM muda
                observer.disconnect();
                observer.observe(chatArea, { childList: true, subtree: true });
                observer.callback = addContactClickListeners;
            }
        }
        // Cria o container do painel CRM
        const crmPanel = document.createElement('div');
        crmPanel.id = 'crm-integration-panel';
        
        // HTML do painel de login (similar ao seu exemplo)
        crmPanel.innerHTML = `
            <div class="crm-login-container">
                <div style="display:flex;align-items:center;justify-content:end;margin-bottom: 20px;">                    
                    <label class="switch">
                        <input type="checkbox" id="crm-switch" checked>
                        <span class="slider"></span>
                    </label>
                </div>
                <div class="crm-header">
                    <h2>CRM - Funifier</h2>
                    <h3>Entrar com usuário senha e service</h3>
                    <hr>
                    <div class="service-selection">
                        <div class="form-group">
                            <label for="crm-apikey" style="text-align: left;margin-left: 10px;">ApiKey</label>
                            <input type="text" id="crm-apikey" placeholder="Sua ApiKey">
                        </div>
                        <div class="form-group">
                            <label for="crm-service" style="text-align: left;margin-left: 10px;">Service</label>
                            <input type="text" id="crm-service" placeholder="Ex: https://service2.funifier.com">
                        </div>                        
                        <button id="crm-service-btn">Próximo</button>
                    </div>
                    <div class="login-form" style="display:none;">
                        <div class="form-group">
                            <label for="crm-email" style="text-align: left;margin-left: 10px;">Login</label>
                            <input type="email" id="crm-email" placeholder="Seu e-mail">
                        </div>
                        <div class="form-group">
                            <label for="crm-password" style="text-align: left;margin-left: 10px;">Senha</label>
                            <input type="password" id="crm-password" placeholder="Sua senha">
                        </div>
                        <button id="crm-login-btn">Entrar</button>
                        <button id="crm-back-btn" style="margin-top:10px;">Voltar</button>
                    </div>
                    <p class="forgot-password">Esqueceu sua senha?</p>
                </div>
            </div>
        `;
        
        // Adiciona o painel ao corpo da página
        document.body.appendChild(crmPanel);
    // Estilo do switch
    const style = document.createElement('style');
    style.innerHTML = `
    .switch { position: relative; display: inline-block; width: 46px; height: 24px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #ccc; transition: .4s; border-radius: 24px; }
    .slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: #fff; transition: .4s; border-radius: 50%; }
    input:checked + .slider { background-color: #ff9800; }
    input:checked + .slider:before { transform: translateX(22px); }
    `;
    document.head.appendChild(style);
        // Função para ativar/desativar integração e menu de contexto
        let integrationActive = true;
        const switchInput = document.getElementById('crm-switch');
        if (switchInput) {
            switchInput.addEventListener('change', function() {
                integrationActive = this.checked;
            });
        }

        // Adiciona menu de contexto nas mensagens do WhatsApp quando ativo
        function addContextMenuToMessages() {
            document.addEventListener('contextmenu', function(e) {
                if (!integrationActive) return;
                // Verifica se clicou em uma mensagem do WhatsApp
                let msgDiv = e.target.closest('.message-in, .message-out, ._ak1q, ._ak1r');
                if (msgDiv) {
                    e.preventDefault();
                    // Remove menu anterior se existir
                    let oldMenu = document.getElementById('crm-context-menu');
                    if (oldMenu) oldMenu.remove();
                    // Cria menu
                    const menu = document.createElement('div');
                    menu.id = 'crm-context-menu';
                    menu.style.position = 'fixed';
                    menu.style.top = e.clientY + 'px';
                    menu.style.left = e.clientX + 'px';
                    menu.style.background = '#232323';
                    menu.style.color = '#fff';
                    menu.style.padding = '10px 18px';
                    menu.style.borderRadius = '8px';
                    menu.style.boxShadow = '0 2px 8px rgba(0,0,0,0.18)';
                    menu.style.zIndex = 9999;
                    menu.style.cursor = 'pointer';
                    menu.innerHTML = '<span style="color:#ff9800;font-weight:bold;">Importar mensagem para o CRM</span>';
                    menu.addEventListener('click', function() {
                        // Aqui você pode implementar a lógica de importação da mensagem
                        alert('Mensagem importada para o CRM!');
                        menu.remove();
                    });
                    document.body.appendChild(menu);
                    // Remove menu ao clicar fora
                    document.addEventListener('click', function removeMenu(ev) {
                        if (ev.target !== menu) {
                            menu.remove();
                            document.removeEventListener('click', removeMenu);
                        }
                    });
                }
            });
        }
        addContextMenuToMessages();
        
    // Estiliza o WhatsApp Web para acomodar nosso painel
    document.body.style.display = 'flex';
    var app = document.querySelector('#app');
    if (app) app.style.width = '80%';
    document.getElementById('crm-integration-panel').style.width = '20%';

        // Inicializa o Funifier com a ApiKey e Service
        document.getElementById('crm-service-btn').addEventListener('click', () => {
            const service = document.getElementById('crm-service').value;
            const apikey = document.getElementById('crm-apikey').value;

            // Salva service no localStorage
            localStorage.setItem('serviceCrm', service);

            // Inicializa Funifier se disponível e se Funifier.init for função
            if (typeof Funifier !== 'undefined' && typeof Funifier.init === 'function') {
                var result = Funifier.init({
                    apiKey: apikey,
                    service: service
                });
                if (result && typeof result.then === 'function') {
                    result.then(() => {
                        console.log('Funifier conectado!');
                    });
                } else {
                    console.log('Funifier inicializado!');
                }
            }
            // Esconde service-selection e mostra login-form
            var serviceSel = crmPanel.querySelector('.service-selection');
            var loginForm = crmPanel.querySelector('.login-form');
            if (serviceSel && loginForm) {
                serviceSel.style.display = 'none';
                loginForm.style.display = 'block';
            }
        });

        // Botão de voltar para service-selection
        document.getElementById('crm-back-btn').addEventListener('click', () => {
            document.querySelector('.login-form').style.display = 'none';
            document.querySelector('.service-selection').style.display = 'block';
        });
        
        // Lógica de login
        document.getElementById('crm-login-btn').addEventListener('click', () => { 
            const email = document.getElementById('crm-email').value;
            const password = document.getElementById('crm-password').value;

            // Tenta autenticar usando Funifier.auth.authenticate
            if (typeof Funifier !== 'undefined' && Funifier.auth && typeof Funifier.auth.authenticate === 'function') {
                Funifier.auth.authenticate(
                    { grant_type: 'password', player: email, password: password },
                    function (err, data) {
                        if (err) {
                            if (err.errorCode == 500) {
                                alert('Usuário ou senha inválidos!');
                            } else if (typeof err === 'string' && err.indexOf('password incorrect') !== -1) {
                                alert('Senha inválida!');
                            } else if (typeof err === 'string' && err.indexOf('does not exist') !== -1) {
                                alert('Usuário ' + email + ' não existe, peça ao administrador para criar!');
                            } else {
                                alert('Erro: ' + err);
                            }
                        } else if (data) {
                            // Salva loginCrm e tokenCrm no localStorage
                            const tokenCrm = `${data.token_type} ${data.access_token}`;
                            localStorage.setItem('loginCrm', email);
                            localStorage.setItem('tokenCrm', tokenCrm);
                            alert('Login realizado');
                            // Busca dados do usuário
                            getPlayerInfo(email, tokenCrm);
                        }
                    }
                );
            } else {
                alert('Funifier não está disponível ou não suporta autenticação.');
            }

            // Função para buscar informações do player
            function getPlayerInfo(loginCrm, tokenCrm) {
                const service = localStorage.getItem('serviceCrm');
                fetch(`${service}/v3/player/${loginCrm}/status`, {
                    method: 'GET',
                    headers: {
                        'Authorization': tokenCrm,
                        'content-type': 'application/json',
                        'cache-control': 'no-cache'
                    }
                })
                .then(response => response.json())
                .then(data => {
                    if (data && data._id) {
                        showUserPanel(data);
                    } else {
                        alert('Não foi possível obter informações do usuário.');
                    }
                })
                .catch(err => {
                    console.log(err);
                    alert('Erro ao buscar informações do usuário.');
                });
            }
        });
        
        // Função para mostrar painel do usuário logado e painel do contato
        function showUserPanel(userData, selectedContact = null) {
            const tokenCrm = localStorage.getItem('tokenCrm');
            const serviceCrm = localStorage.getItem('serviceCrm');
            const ownerEmail = userData.name;
            const payload = [
                {
                    "$match": {
                        "active": { "$ne": false },
                        "$or": [
                            { "visible_to": { "$exists": false } },
                            { "visible_to": "all" },
                            { "visible_to": "owner", "owner": ownerEmail }
                        ]
                    }
                }
            ];
            const quickMessages = [
                "Bom dia, tudo bem com você?",
                "Boa tarde, tudo bem com você?",
                "Posso entrar em contato com você agora?"
            ];
            const handIcon = `<img src="https://s3.amazonaws.com/funifier/games/689e2e147643362f7fa6f4c3/images/689f752f7643362f7fa728c9_original_hand.png" alt="Funifier" style="width:70px;height:50px;border-radius:8px;">`;
            function highlightContact(contact) {
                return `<div style="background:#232323;border-left:4px solid #ff9800;padding:10px 16px;margin:16px 0 8px 0;border-radius:6px;font-size:1.0rem;color:#fff;font-weight:normal;"><b>Contato: </b>${contact.name}<br><span style='font-size:0.95rem;color:#ff9800;'>${contact.number}</span></div>`;
            }
            function renderPanel(options, selectedContact) {
                let contactHtml = '';
                let quickMsgHtml = '';
                let funnelHtml = '';
                if (!selectedContact) {
                    contactHtml = `<div style="display:flex;align-items:center;margin:18px 0 8px 0;">${handIcon}<span style="color:#000;font-size:1.1rem;">Selecione um contato no WhatsApp</span></div>`;
                } else {
                    contactHtml = highlightContact(selectedContact);
                    funnelHtml = '<div class="crm-select"><label for="crm-select" style="display:block;margin-top:24px;color:#ff9800;">Selecione um funil:</label><select id="crm-select" style="width:100%;padding:10px;border-radius:6px;margin-top:10px;background:initial;color:#000;">';
                    funnelHtml += '<option value="">Selecione</option>';
                    if (Array.isArray(options)) {
                        options.forEach(obj => {
                            funnelHtml += `<option value="${obj._id}" data-name="${obj.name}" data-number="${obj.number||''}">${obj.name}</option>`;
                        });
                    }
                    funnelHtml += '</select></div>';
                    quickMsgHtml = `<div class="crm-quickmsg"><label for='crm-quickmsg' style='color:#ff9800;margin-top:12px;display:block;'>Mensagem rápida:</label><select id='crm-quickmsg' style='width:100%;padding:10px;border-radius:6px;margin-top:8px;background:initial;color:#000;'><option value=''>Selecione uma operação</option>${quickMessages.map(msg => `<option value="${msg}">${msg}</option>`).join('')}</select></div>`;
                }
                document.querySelector('.crm-login-container').innerHTML = `
                    <div class="crm-main-panel">
                        <h2>Bem-vindo, <span style="color:#ff9800;">${ownerEmail}</span></h2>
                        ${contactHtml}
                        ${funnelHtml}
                        ${quickMsgHtml}
                    </div>
                `;

                // Evento para seleção de contato
                if (!selectedContact) {
                    const crmSelect = document.getElementById('crm-select');
                    if (crmSelect) {
                        crmSelect.addEventListener('change', function() {
                            const sel = this.options[this.selectedIndex];
                            if (sel.value) {
                                const contact = {
                                    _id: sel.value,
                                    name: sel.getAttribute('data-name'),
                                    number: sel.getAttribute('data-number')
                                };
                                renderPanel(options, contact);
                            }
                        });
                    }
                }

                // Evento para mensagem rápida
                if (selectedContact) {
                    const quickMsgSelect = document.getElementById('crm-quickmsg');
                    if (quickMsgSelect) {
                        quickMsgSelect.addEventListener('change', function() {
                            if (this.value) {
                                // Insere mensagem na área de envio do WhatsApp (campo correto)
                                const inputArea = document.querySelector('#main > footer > div.x1n2onr6.xhtitgo.x9f619.x78zum5.x1q0g3np.xuk3077.xjbqb8w.x1wiwyrm.xvc5jky.x11t971q.xquzyny.xnpuxes.copyable-area > div > span > div > div._ak1r > div > div.x1n2onr6.xh8yej3.xjdcl3y.lexical-rich-text-input > div.x1hx0egp.x6ikm8r.x1odjw0f.x1k6rcq7.x6prxxf > p');
                                if (inputArea) {
                                    inputArea.focus();
                                    // Para garantir compatibilidade, use insertText ou fallback para innerText
                                    try {
                                        document.execCommand('insertText', false, this.value);
                                    } catch (e) {
                                        inputArea.innerText = this.value;
                                    }
                                }
                            }
                        });
                    }
                }
            }

            // Consulta contatos e renderiza painel
            fetch(`${serviceCrm}/v3/database/pipeline/aggregate?strict=true`, {
                method: 'POST',
                headers: {
                    'Authorization': tokenCrm,
                    'content-type': 'application/json',
                    'cache-control': 'no-cache'
                },
                body: JSON.stringify(payload)
            })
            .then(response => response.json())
            .then(options => {
                renderPanel(options, selectedContact);
                // Observa seleção de contato e atualiza painel
                function observeContactSelection(options) {
                    let lastContact = null;
                    const observer = new MutationObserver(() => {
                        const contact = getSelectedContact();
                        if (contact && (!lastContact || contact.name !== lastContact.name || contact.number !== lastContact.number)) {
                            lastContact = contact;
                            showUserPanel(userData, contact);
                        }
                    });
                    const chatArea = document.querySelector('#app');
                    if (chatArea) {
                        observer.observe(chatArea, { childList: true, subtree: true });
                    }
                    // Adiciona listener de clique nos itens da lista de contatos
                    function addContactClickListeners() {
                        const contactItems = document.querySelectorAll('[data-testid="cell-frame-container"]');
                        contactItems.forEach(item => {
                            item.addEventListener('click', () => {
                                setTimeout(() => {
                                    const contact = getSelectedContact();
                                    if (contact && (!lastContact || contact.name !== lastContact.name || contact.number !== lastContact.number)) {
                                        lastContact = contact;
                                        showUserPanel(userData, contact);
                                    }
                                }, 200);
                            });
                        });
                    }
                    addContactClickListeners();
                }
                observeContactSelection(options);
            })
            .catch(err => {
                document.querySelector('.crm-login-container').innerHTML = `<div class="crm-main-panel"><h2>Bem-vindo, ${ownerEmail}</h2><p style="color:red;">Erro ao buscar contatos: ${err}</p></div>`;
            });
        }

        // No login, chame showUserPanel(data)
        // Remova a função showCRMPanel, pois showUserPanel cobre ambos os casos
    }
// Fim do if principal
}
    // Fim da função showUserPanel
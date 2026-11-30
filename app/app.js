// AgroCâmbio Web — aplicação client side, sem bibliotecas ou framework.
;(function () {
    'use strict'

    const { MOEDAS, interpretarValor, validarCotacoes, validarHistorico, calcularReceita,
        cacheNoPrazo, recuperarCache, formatarReais } = window.AgroCambioRegras
    const URL_COTACOES = 'https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,CNY-BRL'
    const URL_HISTORICO = 'https://economia.awesomeapi.com.br/json/daily/USD-BRL/7'
    const CHAVE_CACHE = 'agrocambio-cotacoes-v2'
    const TEMPO_LIMITE = 10000
    const INTERVALO = 60000
    const estado = { cotacoes: null, consultadoEm: null, origem: 'nenhuma', carregando: false,
        historico: [], carregandoHistorico: false, ultimaTentativa: 0 }

    function selecionar(seletor) { return document.querySelector(seletor) }
    function selecionarTodos(seletor) { return [...document.querySelectorAll(seletor)] }
    function escrever(seletor, texto) { selecionar(seletor).textContent = texto }
    function dataHora(milisegundos) {
        return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(milisegundos)
    }
    function dataCurta(segundos) {
        return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(segundos * 1000)
    }

    async function buscarJSON(url) {
        const controller = new AbortController()
        const limite = setTimeout(() => controller.abort(), TEMPO_LIMITE)
        try {
            const resposta = await fetch(url, { signal: controller.signal })
            if (!resposta.ok) throw new Error('HTTP ' + resposta.status)
            return await resposta.json()
        } finally {
            clearTimeout(limite)
        }
    }

    function aviso(texto, tipo = 'normal') {
        const elemento = selecionar('#aviso-cotacoes')
        elemento.textContent = texto
        elemento.dataset.tipo = tipo
    }

    function cotacoesDisponiveis() {
        return !!estado.cotacoes && cacheNoPrazo(estado.consultadoEm)
    }

    function atualizarBotoes() {
        selecionarTodos('[data-converter]').forEach(botao => {
            botao.disabled = estado.carregando || !cotacoesDisponiveis()
        })
        selecionar('#atualizar').disabled = estado.carregando
        selecionar('#atualizar').classList.toggle('carregando', estado.carregando)
        escrever('#texto-atualizar', estado.carregando ? 'Atualizando…' : 'Atualizar cotações')
        selecionar('#lista-cotacoes').setAttribute('aria-busy', String(estado.carregando))
    }

    function apresentarCotacoes() {
        for (const codigo of Object.keys(MOEDAS)) {
            const moeda = estado.cotacoes && estado.cotacoes[codigo]
            const card = selecionar('[data-codigo="' + codigo + '"]')
            for (const campo of ['compra', 'minima', 'maxima']) {
                card.querySelector('[data-campo="' + campo + '"]').textContent =
                    moeda ? formatarReais(moeda[campo], 4) : '—'
            }
            const variacao = card.querySelector('[data-campo="variacao"]')
            variacao.textContent = moeda ? (moeda.variacao > 0 ? '+' : '') +
                new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(moeda.variacao) + '%' : '—'
            variacao.dataset.sinal = moeda ? (moeda.variacao > 0 ? 'alta' : moeda.variacao < 0 ? 'queda' : 'neutro') : ''
            card.querySelector('time').textContent = moeda ? dataHora(moeda.horario * 1000) : 'Aguardando consulta'
            if (moeda) card.querySelector('time').dateTime = new Date(moeda.horario * 1000).toISOString()
        }
        escrever('#consulta-em', estado.consultadoEm ? 'Consulta: ' + dataHora(estado.consultadoEm) : 'Aguardando a primeira consulta')
        escrever('#origem-dados', estado.origem === 'salvos' ? 'Dados salvos' : estado.cotacoes ? 'Dados da API' : 'Sem cotação')
        selecionar('#origem-dados').dataset.tipo = estado.origem
        selecionarTodos('[data-aviso-conversor]').forEach(item => {
            item.textContent = cotacoesDisponiveis() ?
                (estado.origem === 'salvos' ? 'A conversão usará a última cotação válida salva.' : 'Cotação de compra da última consulta disponível.') :
                'Aguarde uma cotação válida para converter.'
        })
    }

    function lerCache() {
        try { return recuperarCache(localStorage.getItem(CHAVE_CACHE)) } catch (erro) { return null }
    }

    function salvarCache(dados, consultadoEm) {
        try { localStorage.setItem(CHAVE_CACHE, JSON.stringify({ dados, consultadoEm })) } catch (erro) {
            // Armazenamento bloqueado não impede o uso das cotações recebidas.
        }
    }

    async function carregarCotacoes() {
        if (estado.carregando) return
        estado.carregando = true
        estado.ultimaTentativa = Date.now()
        atualizarBotoes()
        aviso('Consultando dólar, euro e yuan…')
        try {
            const dados = await buscarJSON(URL_COTACOES)
            estado.cotacoes = validarCotacoes(dados)
            estado.consultadoEm = Date.now()
            estado.origem = 'api'
            salvarCache(dados, estado.consultadoEm)
            aviso('Cotações recebidas. O horário de negociação aparece em cada moeda.')
        } catch (erro) {
            const salvo = cotacoesDisponiveis() ?
                { cotacoes: estado.cotacoes, consultadoEm: estado.consultadoEm } : lerCache()
            if (salvo) {
                Object.assign(estado, salvo, { origem: 'salvos' })
                aviso('Não foi possível atualizar. Exibindo os últimos dados salvos, dentro do prazo de sete dias.', 'salvos')
            } else {
                Object.assign(estado, { cotacoes: null, consultadoEm: null, origem: 'nenhuma' })
                aviso('Não foi possível consultar as cotações. Confira sua conexão e tente Atualizar cotações.', 'erro')
            }
        } finally {
            estado.carregando = false
            apresentarCotacoes()
            atualizarBotoes()
        }
    }

    function limparResultado(formulario) {
        const bloco = selecionar('#' + formulario.dataset.resultado)
        bloco.querySelector('[data-resultado-vazio]').hidden = false
        bloco.querySelector('[data-resultado-conteudo]').hidden = true
        bloco.querySelector('[data-valor-final]').textContent = '—'
        formulario.querySelector('[data-erro]').textContent = ''
        formulario.querySelector('input').removeAttribute('aria-invalid')
    }

    function converter(formulario) {
        limparResultado(formulario)
        const campo = formulario.querySelector('input')
        const erro = formulario.querySelector('[data-erro]')
        const valor = interpretarValor(campo.value)
        if (valor === null) {
            erro.textContent = campo.value.trim() ?
                'Informe um valor maior que zero, com até duas casas decimais e no máximo 999.999.999.999,99.' :
                'Informe o valor da venda para continuar.'
            campo.setAttribute('aria-invalid', 'true')
            campo.focus()
            return
        }
        const codigo = formulario.querySelector('select').value
        if (!Object.hasOwn(MOEDAS, codigo) || !cotacoesDisponiveis() || estado.carregando) {
            erro.textContent = 'Aguarde uma cotação válida para a moeda selecionada.'
            return
        }
        const moeda = estado.cotacoes[codigo]
        const resultado = calcularReceita(valor, moeda.compra)
        const bloco = selecionar('#' + formulario.dataset.resultado)
        bloco.querySelector('[data-resultado-vazio]').hidden = true
        bloco.querySelector('[data-resultado-conteudo]').hidden = false
        bloco.querySelector('[data-valor-final]').textContent = formatarReais(resultado)
        bloco.querySelector('[data-formula]').textContent = new Intl.NumberFormat('pt-BR', {
            style: 'currency', currency: codigo
        }).format(valor) + ' × ' + formatarReais(moeda.compra, 4) + ' por ' + codigo
        bloco.querySelector('[data-fonte-resultado]').textContent =
            'Compra de ' + dataHora(moeda.horario * 1000) +
            (estado.origem === 'salvos' ? ' · Estimativa com dados salvos.' : ' · AwesomeAPI.')
        const linha = bloco.querySelector('[data-linha-resultado]')
        if (linha) {
            const valores = [new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor),
                codigo, formatarReais(moeda.compra, 4), formatarReais(resultado), dataHora(Date.now())]
            linha.replaceChildren(...valores.map(texto => {
                const celula = document.createElement('td')
                celula.textContent = texto
                return celula
            }))
        }
    }

    function svgElemento(nome, atributos = {}, texto = '') {
        const elemento = document.createElementNS('http://www.w3.org/2000/svg', nome)
        for (const [chave, valor] of Object.entries(atributos)) elemento.setAttribute(chave, valor)
        if (texto) elemento.textContent = texto
        return elemento
    }

    function desenharGrafico(container) {
        const pontos = estado.historico
        const svg = svgElemento('svg', { viewBox: '0 0 650 280', role: 'img',
            'aria-label': 'Cotações de compra do dólar: ' + pontos.map(p => dataCurta(p.horario) + ', ' + formatarReais(p.compra, 4)).join('; ') })
        const valores = pontos.map(p => p.compra)
        const minimo = Math.min(...valores)
        const maximo = Math.max(...valores)
        const folga = Math.max((maximo - minimo) * 0.2, maximo * 0.002)
        const base = minimo - folga
        const topo = maximo + folga
        const x = i => pontos.length === 1 ? 360 : 92 + i * (524 / (pontos.length - 1))
        const y = valor => 225 - ((valor - base) / (topo - base)) * 196
        for (let i = 0; i <= 4; i++) {
            const valor = base + (topo - base) * i / 4
            svg.append(svgElemento('line', { x1: 88, x2: 620, y1: y(valor), y2: y(valor), class: 'grade-grafico' }))
            svg.append(svgElemento('text', { x: 77, y: y(valor) + 5, 'text-anchor': 'end', class: 'eixo-grafico' }, formatarReais(valor, 3)))
        }
        const linha = pontos.map((p, i) => x(i) + ',' + y(p.compra)).join(' ')
        if (pontos.length > 1) {
            svg.append(svgElemento('polygon', { points: x(0) + ',225 ' + linha + ' ' + x(pontos.length - 1) + ',225', class: 'area-grafico' }))
            svg.append(svgElemento('polyline', { points: linha, class: 'linha-grafico' }))
        }
        pontos.forEach((p, i) => {
            const ponto = svgElemento('circle', { cx: x(i), cy: y(p.compra), r: 5, class: 'ponto-grafico' })
            ponto.append(svgElemento('title', {}, dataHora(p.horario * 1000) + ': ' + formatarReais(p.compra, 4)))
            svg.append(ponto)
            svg.append(svgElemento('text', { x: x(i), y: 257, 'text-anchor': 'middle', class: 'eixo-grafico' }, dataCurta(p.horario)))
        })
        container.replaceChildren(svg)
    }

    function apresentarHistorico() {
        selecionarTodos('[data-grafico]').forEach(desenharGrafico)
        const linhas = estado.historico.slice().reverse().map(ponto => {
            const linha = document.createElement('tr')
            for (const texto of [dataHora(ponto.horario * 1000), formatarReais(ponto.compra, 4)]) {
                const celula = document.createElement('td')
                celula.textContent = texto
                linha.append(celula)
            }
            return linha
        })
        selecionar('#corpo-historico').replaceChildren(...linhas)
        const primeiro = estado.historico[0]
        const ultimo = estado.historico.at(-1)
        selecionarTodos('[data-periodo]').forEach(item => {
            item.textContent = estado.historico.length + ' registro(s) · ' + dataCurta(primeiro.horario) + ' a ' + dataCurta(ultimo.horario)
        })
        escrever('#historico-mensagem', 'Valores recebidos da AwesomeAPI. A fonte pode retornar menos de sete registros.')
    }

    async function carregarHistorico() {
        if (estado.carregandoHistorico) return
        estado.carregandoHistorico = true
        selecionar('#atualizar-historico').disabled = true
        escrever('#historico-mensagem', 'Consultando o histórico do dólar…')
        selecionarTodos('[data-grafico]').forEach(item => item.setAttribute('aria-busy', 'true'))
        try {
            const dados = await buscarJSON(URL_HISTORICO)
            estado.historico = validarHistorico(dados)
            apresentarHistorico()
        } catch (erro) {
            escrever('#historico-mensagem', estado.historico.length ?
                'Não foi possível atualizar o histórico. Mantendo os registros recebidos nesta sessão.' :
                'Histórico indisponível. Você pode tentar novamente em Atualizar histórico; as cotações e o conversor continuam independentes.')
            if (!estado.historico.length) {
                selecionarTodos('[data-grafico]').forEach(item => {
                    const texto = document.createElement('p')
                    texto.className = 'grafico-vazio'
                    texto.textContent = 'Não foi possível carregar o gráfico.'
                    item.replaceChildren(texto)
                })
                const linha = document.createElement('tr')
                const celula = document.createElement('td')
                celula.colSpan = 2
                celula.textContent = 'Nenhum registro disponível.'
                linha.append(celula)
                selecionar('#corpo-historico').replaceChildren(linha)
            }
        } finally {
            estado.carregandoHistorico = false
            selecionar('#atualizar-historico').disabled = false
            selecionarTodos('[data-grafico]').forEach(item => item.setAttribute('aria-busy', 'false'))
        }
    }

    function navegar(focar = true) {
        const rotas = { cotacoes: 'Cotações', conversor: 'Conversor de receita', historico: 'Histórico do dólar', 'como-funciona': 'Como funciona' }
        const solicitada = location.hash.slice(1)
        const atual = Object.hasOwn(rotas, solicitada) ? solicitada : 'cotacoes'
        selecionarTodos('[data-pagina]').forEach(pagina => { pagina.hidden = pagina.id !== atual })
        selecionarTodos('[data-rota]').forEach(link => {
            if (link.dataset.rota === atual) link.setAttribute('aria-current', 'page')
            else link.removeAttribute('aria-current')
        })
        document.title = rotas[atual] + ' · AgroCâmbio Web'
        if (focar) {
            selecionar('#' + atual + ' h1').focus({ preventScroll: true })
            window.scrollTo({ top: 0, behavior: 'auto' })
        }
    }

    selecionarTodos('[data-formulario-conversao]').forEach(formulario => {
        formulario.addEventListener('submit', evento => { evento.preventDefault(); converter(formulario) })
        formulario.addEventListener('input', () => limparResultado(formulario))
        formulario.addEventListener('change', () => {
            escrever('#prefixo-' + formulario.dataset.nome, MOEDAS[formulario.querySelector('select').value].simbolo)
            limparResultado(formulario)
        })
        formulario.addEventListener('reset', () => {
            setTimeout(() => {
                escrever('#prefixo-' + formulario.dataset.nome, 'US$')
                limparResultado(formulario)
            }, 0)
        })
    })
    selecionar('#atualizar').addEventListener('click', carregarCotacoes)
    selecionar('#atualizar-historico').addEventListener('click', carregarHistorico)
    selecionar('.pular-conteudo').addEventListener('click', evento => {
        evento.preventDefault()
        selecionar('#conteudo').focus()
    })
    window.addEventListener('hashchange', () => navegar())
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - estado.ultimaTentativa >= INTERVALO) carregarCotacoes()
    })
    window.addEventListener('online', () => { if (!document.hidden) carregarCotacoes() })
    setInterval(() => { if (!document.hidden) carregarCotacoes() }, INTERVALO)
    escrever('#ano', String(new Date().getFullYear()))
    navegar(false)
    carregarCotacoes()
    carregarHistorico()
}())

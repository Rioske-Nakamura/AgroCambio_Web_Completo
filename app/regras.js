// Regras do AgroCâmbio Web. Utilizadas pelo navegador e pelos testes com Node.js.
;(function () {
    'use strict'

    const MOEDAS = Object.freeze({
        USD: { nome: 'Dólar americano', simbolo: 'US$', codigo: 'USD/BRL' },
        EUR: { nome: 'Euro', simbolo: '€', codigo: 'EUR/BRL' },
        CNY: { nome: 'Yuan chinês', simbolo: 'CN¥', codigo: 'CNY/BRL' }
    })
    const IDADE_MAXIMA_CACHE = 7 * 24 * 60 * 60 * 1000
    const VALOR_MAXIMO = 999999999999.99

    // Aceita o padrão brasileiro e decimal simples com ponto; rejeita ambiguidades.
    function interpretarValor(texto) {
        const entrada = String(texto ?? '').trim()
        if (!entrada || !/^[0-9.,]+$/.test(entrada)) return null
        let normalizado = entrada
        if (entrada.includes(',')) {
            if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(entrada)) return null
            normalizado = entrada.replace(/\./g, '').replace(',', '.')
        } else if (/^\d{1,3}(?:\.\d{3})+$/.test(entrada)) {
            normalizado = entrada.replace(/\./g, '')
        } else if (!/^\d+(?:\.\d{1,2})?$/.test(entrada)) {
            return null
        }
        const valor = Number(normalizado)
        return Number.isFinite(valor) && valor > 0 && valor <= VALOR_MAXIMO ? valor : null
    }

    function numeroFinito(valor) {
        if (!['number', 'string'].includes(typeof valor) || String(valor).trim() === '') return null
        const numero = Number(valor)
        return Number.isFinite(numero) ? numero : null
    }

    function timestampValido(valor) {
        const numero = numeroFinito(valor)
        if (numero === null || numero <= 0 || !Number.isFinite(new Date(numero * 1000).getTime())) {
            throw new Error('Horário de cotação inválido.')
        }
        return numero
    }

    // Converte somente os campos necessários; o JSON externo nunca vira HTML.
    function validarCotacoes(dados) {
        const cotacoes = {}
        for (const codigo of Object.keys(MOEDAS)) {
            const item = dados && dados[codigo + 'BRL']
            if (!item || item.code !== codigo || item.codein !== 'BRL') {
                throw new Error('A fonte retornou uma moeda inválida.')
            }
            const compra = numeroFinito(item.bid)
            const minima = numeroFinito(item.low)
            const maxima = numeroFinito(item.high)
            const variacao = numeroFinito(item.pctChange)
            if (compra === null || compra <= 0 || minima === null || minima <= 0 ||
                    maxima === null || maxima < minima || variacao === null) {
                throw new Error('A fonte retornou valores de cotação inválidos.')
            }
            cotacoes[codigo] = { compra, minima, maxima, variacao, horario: timestampValido(item.timestamp) }
        }
        return cotacoes
    }

    function validarHistorico(dados) {
        if (!Array.isArray(dados) || dados.length === 0) throw new Error('Histórico indisponível.')
        const horarios = new Map()
        for (const item of dados) {
            const compra = numeroFinito(item && item.bid)
            if (compra === null || compra <= 0) throw new Error('Valor inválido no histórico.')
            const horario = timestampValido(item.timestamp)
            horarios.set(horario, { compra, horario })
        }
        return [...horarios.values()].sort((a, b) => a.horario - b.horario).slice(-7)
    }

    function calcularReceita(valor, cotacao) {
        if (!Number.isFinite(valor) || valor <= 0 || valor > VALOR_MAXIMO ||
                !Number.isFinite(cotacao) || cotacao <= 0 || !Number.isFinite(valor * cotacao)) {
            throw new Error('Valor ou cotação inválida para a conversão.')
        }
        // RN03: mantém a precisão da compra; somente a apresentação arredonda.
        return valor * cotacao
    }

    function cacheNoPrazo(consultadoEm, agora = Date.now()) {
        return Number.isFinite(consultadoEm) && consultadoEm > 0 &&
            agora >= consultadoEm && agora - consultadoEm <= IDADE_MAXIMA_CACHE
    }

    function recuperarCache(texto, agora = Date.now()) {
        try {
            const salvo = JSON.parse(texto)
            if (!salvo || !cacheNoPrazo(salvo.consultadoEm, agora)) return null
            return { cotacoes: validarCotacoes(salvo.dados), consultadoEm: salvo.consultadoEm }
        } catch (erro) {
            return null
        }
    }

    function formatarReais(valor, casas = 2) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas
        }).format(valor)
    }

    const regras = { MOEDAS, IDADE_MAXIMA_CACHE, VALOR_MAXIMO, interpretarValor, numeroFinito,
        validarCotacoes, validarHistorico, calcularReceita, cacheNoPrazo, recuperarCache, formatarReais }
    if (typeof module !== 'undefined' && module.exports) module.exports = regras
    if (typeof window !== 'undefined') window.AgroCambioRegras = regras
}())

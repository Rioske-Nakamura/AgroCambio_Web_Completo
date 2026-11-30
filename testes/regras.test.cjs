const test = require('node:test')
const assert = require('node:assert/strict')
const { MOEDAS, VALOR_MAXIMO, IDADE_MAXIMA_CACHE, interpretarValor, calcularReceita,
    validarCotacoes, validarHistorico, recuperarCache, cacheNoPrazo, formatarReais } = require('../app/regras.js')

// Respostas fictícias somente para testes; não são usadas pelo site.
function cotacoesDeTeste() {
    return Object.fromEntries(Object.keys(MOEDAS).map((code, i) => [code + 'BRL', {
        code, codein: 'BRL', bid: String([5.123456, 6.4, 0.75][i]), low: '0.5', high: '7',
        pctChange: '-0.25', timestamp: String(Math.floor(Date.now() / 1000))
    }]))
}

test('interpreta valores brasileiros e decimais simples, incluindo o limite máximo', () => {
    for (const [entrada, esperado] of [['1.250,50', 1250.5], ['1250,50', 1250.5],
        ['1250.50', 1250.5], ['1.000', 1000], ['10', 10], [' 0,01 ', 0.01],
        ['999.999.999.999,99', VALOR_MAXIMO]]) assert.equal(interpretarValor(entrada), esperado, entrada)
})

test('rejeita valor vazio, zero, negativo, excesso de casas, código e entradas ambíguas', () => {
    for (const entrada of ['', ' ', null, '0', '0,00', '-1', '+1', '1e3', 'Infinity', 'NaN',
        '1,234', '1.2345', '1,000.00', '12.34,50', '1000000000000', '<script>alert(1)</script>']) {
        assert.equal(interpretarValor(entrada), null, String(entrada))
    }
})

test('aplica a compra integral e arredonda apenas o texto final', () => {
    assert.equal(calcularReceita(1000, 5), 5000)
    assert.equal(calcularReceita(5000, 5), 25000)
    assert.equal(calcularReceita(1250.5, 5.123456), 1250.5 * 5.123456)
    assert.match(formatarReais(calcularReceita(1000, 5.123456)), /5\.123,46/)
    for (const args of [[0,5], [-1,5], [10,0], [10,-2], [Infinity,5], [VALOR_MAXIMO+1,5]]) {
        assert.throws(() => calcularReceita(...args))
    }
})

test('valida os três pares e descarta textos desnecessários da API', () => {
    const dados = cotacoesDeTeste()
    dados.USDBRL.name = '<img src=x onerror=alert(1)>'
    const resultado = validarCotacoes(dados)
    assert.deepEqual(Object.keys(resultado), ['USD','EUR','CNY'])
    assert.equal(resultado.USD.compra, 5.123456)
    assert.equal(resultado.EUR.compra, 6.4)
    assert.equal(resultado.CNY.compra, 0.75)
    assert.equal(resultado.USD.name, undefined)
})

test('não aceita moeda ausente, referência diferente, valores ou datas inválidas', () => {
    const ausente = cotacoesDeTeste()
    delete ausente.CNYBRL
    assert.throws(() => validarCotacoes(ausente))
    for (const [campo, valor] of [['bid',0], ['bid','abc'], ['low',null], ['high','0.1'],
        ['timestamp','abc'], ['timestamp','0'], ['timestamp','1e30'], ['pctChange',null],
        ['pctChange',''], ['pctChange',false], ['codein','USD'], ['code','CAD']]) {
        const dados = cotacoesDeTeste()
        dados.USDBRL[campo] = valor
        assert.throws(() => validarCotacoes(dados), campo)
    }
})

test('ordena, elimina horários repetidos e limita o histórico a sete registros', () => {
    const base = Math.floor(Date.now()/1000)
    const registros = Array.from({length:9}, (_,i) => ({ bid:String(5+i/100), timestamp:String(base-i*86400) }))
    registros.push({...registros[0]})
    const pontos = validarHistorico(registros)
    assert.equal(pontos.length,7)
    assert.ok(pontos.every((p,i) => i===0 || p.horario>pontos[i-1].horario))
    assert.equal(validarHistorico([registros[0]]).length,1)
    assert.throws(() => validarHistorico([]))
    assert.throws(() => validarHistorico([{bid:'-1',timestamp:String(base)}]))
    assert.throws(() => validarHistorico([{bid:'5',timestamp:'invalido'}]))
})

test('aceita cache de até sete dias e rejeita cache expirado, futuro ou corrompido', () => {
    const agora = Date.now()
    const dados = cotacoesDeTeste()
    const salvar = consultadoEm => JSON.stringify({dados,consultadoEm})
    assert.equal(cacheNoPrazo(agora-IDADE_MAXIMA_CACHE, agora),true)
    assert.equal(recuperarCache(salvar(agora-IDADE_MAXIMA_CACHE),agora).cotacoes.USD.compra,5.123456)
    for(const texto of [null,'{erro',salvar(agora+1),salvar(agora-IDADE_MAXIMA_CACHE-1),
        JSON.stringify({dados:{},consultadoEm:agora})]) assert.equal(recuperarCache(texto,agora),null)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const code = readFileSync(join(root, 'reviews.js'), 'utf8')

const sandbox = { URL, Intl, globalThis: {} }
runInNewContext(code, sandbox)
const { dedupeReviews, safeUrl, authorsMatch, getServiceGroups, renderWidget } = sandbox.globalThis.ZdravidarReviews

assert.equal(authorsMatch('сергей ватутин', 'Сергей Плюснин'), false)
assert.equal(authorsMatch('Ирина', 'Ирина Золотых'), true)
assert.deepEqual([...getServiceGroups({ text: 'Была на ладании у Владимира', service: '' })], ['ladanie'])
assert.deepEqual([...getServiceGroups({ text: 'Сильно болела шея и позвоночник', service: '' })], ['kineziologiya'])
assert.deepEqual([...getServiceGroups({ text: 'Всё прошло отлично', service: '' })], ['other'])

// 1. Точный дубль на 3 площадках склеивается в 1 карточку и сохраняет все 3 ссылки
const exact = dedupeReviews([
  {
    platform: 'yandex',
    author: 'Ирина М.',
    rating: 5,
    date: '2026-12-10',
    text: 'Очень спокойный и внимательный приём, после встречи стало заметно легче поворачивать шею.',
    url: 'https://yandex.ru/maps/org/kineziolog/157285933497/reviews/'
  },
  {
    platform: '2gis',
    author: 'Ирина',
    rating: 5,
    date: '2026-12-11',
    text: 'Очень спокойный и внимательный прием! После встречи стало заметно легче поворачивать шею.',
    url: 'https://2gis.ru/novosibirsk/firm/70000001115220092/tab/reviews'
  },
  {
    platform: 'avito',
    author: 'Ирина',
    rating: 5,
    date: '2026-12-11',
    text: 'Очень спокойный и внимательный приём, после встречи стало заметно легче поворачивать шею',
    url: 'https://www.avito.ru/brands/0aaefcbfe3a661cf93c572bfed80f14f/all?src=search_seller_info&iid=8081855956&sellerId=78ba6ded5d8288b2889fa5400c4b1c'
  }
])

assert.equal(exact.items.length, 1)
assert.equal(exact.stats.duplicatesRemoved, 2)
assert.deepEqual([...exact.items[0].sources.map(s => s.platform)], ['yandex', '2gis', 'avito'])
assert.equal(exact.items[0].author, 'Ирина М.')

// 2. Почти дубль (укороченная версия на Авито + полная на 2ГИС) склеивается с сохранением самого полного текста
const near = dedupeReviews([
  {
    platform: '2gis',
    author: 'Алексей',
    rating: 5,
    date: '2026-12-14',
    text: 'Обратился по поводу напряжения в пояснице после долгой дороги. Специалист подробно объяснил каждый этап и ответил на все вопросы.',
    url: 'https://2gis.ru/novosibirsk/firm/70000001115220092/tab/reviews'
  },
  {
    platform: 'avito',
    author: 'Алексей',
    rating: 5,
    date: '2026-12-15',
    text: 'Обратился по поводу напряжения в пояснице после долгой дороги. Специалист подробно объяснил каждый этап.',
    url: 'https://www.avito.ru/brands/0aaefcbfe3a661cf93c572bfed80f14f/all?src=search_seller_info&iid=8081855956&sellerId=78ba6ded5d8288b2889fa5400c4b1c'
  }
])

assert.equal(near.items.length, 1)
assert.equal(near.stats.duplicatesRemoved, 1)
assert.ok(near.items[0].text.includes('ответил на все вопросы'))
assert.equal(near.items[0].sources.length, 2)

// 3. Разные отзывы (даже одного автора) не склеиваются ошибочно
const distinct = dedupeReviews([
  {
    platform: 'yandex',
    author: 'Мария',
    rating: 5,
    date: '2026-12-01',
    text: 'Была на сеансе ладания, всё прошло очень бережно и в удобной одежде.',
    url: 'https://yandex.ru/maps/org/kineziolog/157285933497/reviews/'
  },
  {
    platform: '2gis',
    author: 'Мария',
    rating: 5,
    date: '2026-12-18',
    text: 'Записалась второй раз на онлайн-встречу по сенсорной адаптации, помогло переключиться после работы.',
    url: 'https://2gis.ru/novosibirsk/firm/70000001115220092/tab/reviews'
  }
])

assert.equal(distinct.items.length, 2)
assert.equal(distinct.stats.duplicatesRemoved, 0)

// 4. Защита ссылок от небезопасных схем
assert.equal(safeUrl('javascript:alert(1)', 'https://2gis.ru'), 'https://2gis.ru')

// 5. Сортировка русских дат (например, "8 ноября 2026" и "5 октября")
const ruSorted = dedupeReviews([
  { platform: 'yandex', author: 'А', rating: 5, date: '5 октября', text: 'Первый тестовый отзыв с русской датой без года.', url: 'https://yandex.ru/maps/' },
  { platform: '2gis', author: 'Б', rating: 5, date: '8 ноября 2026', text: 'Второй тестовый отзыв с русской датой и годом.', url: 'https://2gis.ru/' }
])
assert.equal(ruSorted.items[0].author, 'Б')

// 6. Фильтрация по data-service при монтировании виджета на странице услуги
function makeDom() {
  const makeNode = (tag) => {
    const node = {
      tagName: tag.toUpperCase(),
      children: [],
      dataset: {},
      attributes: {},
      className: '',
      _text: '',
      hidden: false,
      classList: {
        toggle(cls, force) {
          const parts = new Set(node.className.split(/\s+/).filter(Boolean))
          const next = force === undefined ? !parts.has(cls) : Boolean(force)
          if (next) parts.add(cls); else parts.delete(cls)
          node.className = [...parts].join(' ')
        },
        contains(cls) { return node.className.split(/\s+/).includes(cls) }
      },
      setAttribute(k, v) { node.attributes[k] = String(v) },
      getAttribute(k) { return node.attributes[k] },
      addEventListener() {},
      append(...args) { node.children.push(...args) },
      get textContent() { return node._text },
      set textContent(v) { node._text = String(v); if (!v) node.children = [] }
    }
    return node
  }
  const doc = { createElement: makeNode, getElementById: () => null, addEventListener() {} }
  return { doc, makeNode }
}
const { doc, makeNode } = makeDom()
const domSandbox = { URL, Intl, document: doc, globalThis: {} }
runInNewContext(code, domSandbox)
const container = makeNode('div')
container.dataset.service = 'ladanie'
container.dataset.open = 'true'
domSandbox.globalThis.ZdravidarReviews.renderWidget(container, distinct.items, distinct.stats)
const findCards = (n) => [
  ...(n.tagName === 'ARTICLE' ? [n] : []),
  ...(n.children || []).flatMap(c => typeof c === 'object' ? findCards(c) : [])
]
const ladanieCards = findCards(container)
assert.equal(ladanieCards.length, 1)
assert.equal(ladanieCards[0].dataset.author, 'Мария')
assert.equal(ladanieCards[0].dataset.groups, 'ladanie')

// 7. Усиленный фильтр дублей на реальном наборе assets/reviews.json (24 → 18, без ложных склеек)
const realData = JSON.parse(readFileSync(join(root, 'assets/reviews.json'), 'utf8'))
const realDeduped = dedupeReviews(realData.reviews)
assert.equal(realDeduped.stats.rawCount, 24)
assert.equal(realDeduped.stats.uniqueCount, 18)
assert.equal(realDeduped.stats.duplicatesRemoved, 6)
assert.ok(realDeduped.items.some(r => r.author === 'Ирина Золотых' && r.sources.length === 2))
assert.ok(realDeduped.items.some(r => r.author === 'Сергей Ватутин' && r.sources.length === 2))
assert.ok(realDeduped.items.some(r => r.author === 'Сергей Плюснин' && r.sources.length === 1))
assert.ok(realDeduped.items.some(r => r.author === 'Кто Михаил' && r.sources.length === 2))
assert.ok(realDeduped.items.some(r => r.author === 'Городской житель' && r.sources.length === 3))

console.log('OK: тесты виджета и дедупликации отзывов пройдены')

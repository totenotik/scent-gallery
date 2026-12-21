"""Offline notifier tests. No network, server, secrets or production data."""
import sqlite3
import unittest
from unittest.mock import patch
import orders as bot

LINE = dict(name='Тест & <масло>', mg=100000, qty=2, price=129000,
            product_id='20700b31-1939-4c50-9475-e69dc92aff17',
            variant_id='2866ae38-ce93-4a14-9df9-58d0e2d9348a')
ORDER = dict(id='543b90bf-529e-4372-9b25-5ef70f128235', number=11, given='Анна',
             city='Пермь', address='ПВЗ', phone='70000000000', pickup={'code':'PRM19'},
             subtotal=258000, items=[LINE])


class Tests(unittest.TestCase):
    def test_content(self):
        text, = bot.messages(ORDER)
        for part in ('№11', 'Имя: Анна', '+70000000000', 'PRM19', '100 г', '2580 ₽ (2 × 1290 ₽)',
                     'Тест &amp; &lt;масло&gt;', '/admin/orders?id=', '/oils/', 'Cart'):
            self.assertIn(part, text)
        self.assertNotIn('email', text.lower())
        self.assertEqual(bot.pack(dict(mg=0, ml=100)), '0,1 л')
        self.assertEqual(bot.pack(dict(mg=1500000)), '1,5 кг')

    def test_binding(self):
        def answer(token, method, **kw):
            if method == 'getMe':
                return {'username': bot.BOT}
            if method == 'getWebhookInfo':
                return {}
            return [{'update_id': n, 'message': {'chat': {'id': n, 'type': kind}, 'from': {'id': n},
                                                 'text': text}} for n, kind, text in
                    [(1,'private','/start'), (2,'group','/start nonce'), (3,'private','/start nonce')]]
        with patch.object(bot, 'api', answer), patch.object(bot.secrets,'token_hex',return_value='nonce'):
            self.assertEqual(bot.bind('123:'+'x'*32),3)

    def test_retry(self):
        chunks = list(bot.messages(dict(ORDER, items=[LINE]*200)))
        self.assertTrue(all(len(t.encode('utf-16-le'))<=8192 for t in chunks))
        state = sqlite3.connect(':memory:')
        state.execute("CREATE TABLE sent(number INTEGER PRIMARY KEY, parts INTEGER, done INTEGER)")
        def fake(sql):
            if 'row_to_json' in sql:
                return [dict(ORDER, items=[LINE]*200)]
            self.assertIn('number > 10', sql)
            return [11]
        cfg = {'after': 10}
        with patch.object(bot,'query',fake), patch.object(bot.time,'sleep'), patch.object(bot,'send') as send:
            send.side_effect = [True, bot.Retry(30)]
            with self.assertRaises(bot.Retry):
                bot.process(cfg, state)
            send.reset_mock(side_effect=True)
            bot.process(cfg, state)
            bot.process(cfg, state, True)
            self.assertEqual([c.args[1] for c in send.call_args_list], chunks[1:])


if __name__ == '__main__':
    unittest.main()

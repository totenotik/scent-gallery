import sqlite3
import unittest
from unittest.mock import patch
import orders

sample = dict(id='00000000-0000-4000-8000-000000000001', number=45, given='Анна', phone='70000000000',
              email='hidden@example.com', address='Секретная 1', name='Петрова Анна Ивановна',
              city='Пермь', delivery=None, subtotal=209500, status='new',
              items=[dict(name='Аромат', mg=2500, price=57500, qty=2),
                     dict(name='Основа', ml=100, price=124500, qty=1)])


def event(kind='dialog'):
    return {'update_type':'message_created','message':{
        'recipient':{'chat_type':kind},'sender':{'user_id':77,'is_bot':False},'body':{'text':'secret'}}}


class TestMax(unittest.TestCase):
    def test_receipt(self):
        text, = orders.messages(sample)
        for part in ['2,5 г','0,1 л','2 шт. × 575,00 ₽ = 1 150,00 ₽','Товары: 2 395,00 ₽',
                     '−300,00 ₽','2 095,00 ₽','Имя: Анна','Телефон: +70000000000','Город: Пермь',
                     'Доставка: Уточняется','Заказ оформлен · №45']:
            self.assertIn(part,text)
        for part in ['Петрова','Ивановна','hidden@example.com','Секретная']:
            self.assertNotIn(part,text)
        plain, = orders.messages(dict(sample, subtotal=239500, delivery=15000))
        self.assertNotIn('Скидка',plain)
        self.assertIn('С доставкой: 2 545,00 ₽',plain)

    def test_binding(self):
        self.assertEqual(orders.recipient(event(),'secret'),77)
        self.assertIsNone(orders.recipient(event('chat'),'secret'))
        self.assertIsNone(orders.recipient(event(),'wrong'))
        forwarded=event()
        forwarded['message']['link']={'type':'forward'}
        self.assertIsNone(orders.recipient(forwarded,'secret'))

    def test_delivery(self):
        with patch.object(orders,'api',return_value={'message':{'body':{}}}) as api:
            orders.send(dict(token='test',chat=77),'пример')
            api.assert_called_once_with('test','/messages?user_id=77&disable_link_preview=true',{'text':'пример'})

    def test_retry(self):
        receipt=dict(sample,items=sample['items']*100)
        chunks=list(orders.messages(receipt))
        self.assertGreater(len(chunks),1)
        self.assertTrue(all(len(c.encode('utf-16-le'))<=8000 for c in chunks))
        def query(sql):
            if sql.startswith('SELECT number'):
                self.assertIn('number > 44 ',sql)
                return [45]
            for field in ('address','email','pickup'):
                self.assertNotIn(field,sql)
            return [receipt]
        state=sqlite3.connect(':memory:')
        state.execute('CREATE TABLE sent(number INTEGER PRIMARY KEY, parts INTEGER, done INTEGER)')
        cfg={'after':44}
        sent=[]
        def sender(config,text):
            if text == chunks[1] and len(sent)==1:
                sent.append(None)
                raise TimeoutError()
            sent.append(text)
        with patch.object(orders,'query',query),patch.object(orders,'send',sender),patch.object(orders.time,'sleep'):
            with self.assertRaises(TimeoutError):
                orders.process(cfg,state)
            orders.process(cfg,state)
            orders.process(cfg,state,True)
        self.assertEqual([x for x in sent if x],chunks)
        state.close()


if __name__ == '__main__':
    unittest.main()

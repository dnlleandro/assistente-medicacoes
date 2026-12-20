-- 1.6.0: a área "Administração" de quem cuida passou a se chamar
-- "Configurações"; o tipo das operações já registradas acompanha o
-- nome novo para a tela continuar reconhecendo o andamento delas.
UPDATE operacoes SET tipo = 'configuracoes-notificacao' WHERE tipo = 'administracao-notificacao';

const messages = {
  pt: {
    translations: {
      validation: {
        required: "Campo obrigatório",
        tooShort: "Muito curto!",
        tooLong: "Muito longo!",
        email: "E-mail inválido",
        colorRequired: "A cor é obrigatória",
      },
      roles: {
        admin: "Administrador",
        user: "Usuário",
      },
      errors: { generic: "Ocorreu um erro!" },
      routeLoad: { loading: "Carregando página…", error: "Não foi possível carregar esta página.", reload: "Recarregar página" },
      media: {
        image: "imagem",
        openPreview: "Abrir prévia da imagem",
        preview: "Prévia da imagem",
        imageLoading: "Carregando imagem…",
        imageError: "Não foi possível carregar a imagem.",
        rotateLeft: "Girar à esquerda",
        rotateRight: "Girar à direita",
        zoomIn: "Ampliar",
        zoomOut: "Reduzir",
        downloadOriginal: "Baixar original",
        downloadRotated: "Baixar imagem girada",
        preparingDownload: "Preparando o download…",
        downloadRotatedError: "Não foi possível baixar a imagem girada. Tente novamente ou baixe a original.",
        closePreview: "Fechar",
      },
      toast: { close: "fechar" },
      autocomplete: {
        loading: "Carregando…",
        noOptions: "Sem opções",
        clear: "Limpar",
        open: "Abrir",
        close: "Fechar",
      },
      emojiPicker: {
        title: "Seletor de emojis",
        search: "Buscar",
        clear: "Limpar",
        notfound: "Nenhum emoji encontrado",
        categorieslabel: "Categorias de emojis",
        categories: {
          search: "Resultados da busca",
          recent: "Mais usados",
          people: "Rostos e pessoas",
          nature: "Animais e natureza",
          foods: "Comida e bebida",
          activity: "Atividades",
          places: "Viagens e lugares",
          objects: "Objetos",
          symbols: "Símbolos",
          flags: "Bandeiras",
          custom: "Personalizados",
        },
      },
      management: {
        search: "Buscar registros",
        avatar: "Avatar",
        openChat: "Abrir conversa",
        edit: "Editar",
        delete: "Excluir",
        loading: "Carregando registros…",
        empty: "Nenhum registro encontrado.",
        loadError: "Não foi possível carregar os registros.",
        scrollHint: "Role para os lados para ver mais colunas.",
      },
      signup: {
        title: "Cadastre-se",
        toasts: {
          success: "Usuário criado com sucesso! Faça seu login!!!.",
          fail: "Erro ao criar usuário. Verifique os dados informados.",
        },
        form: {
          name: "Nome",
          email: "Email",
          password: "Senha",
        },
        buttons: {
          submit: "Cadastrar",
          submitting: "Cadastrando…",
          login: "Já tem uma conta? Entre!",
        },
      },
      login: {
        title: "Login",
        form: {
          email: "Email",
          password: "Senha",
        },
        buttons: {
          submit: "Entrar",
          submitting: "Entrando…",
          register: "Não tem um conta? Cadastre-se!",
        },
      },
      auth: {
        showPassword: "Mostrar senha",
        toasts: {
          success: "Login efetuado com sucesso!",
        },
      },
      dashboard: {
        charts: {
          hourly: "Tickets criados por hora",
          perDay: {
            title: "Tickets hoje: ",
          },
        },
        operators: {
          title: "Atividade dos operadores",
          name: "Operador",
          open: "Abertos",
          pending: "Aguardando",
          closed: "Fechados",
          total: "Total",
          lastActive: "Última atividade",
        },
        states: {
          countLoading: "Carregando total…",
          countError: "Não foi possível carregar o total.",
          chartLoading: "Carregando os tickets de hoje…",
          chartError: "Não foi possível carregar os tickets de hoje.",
          chartEmpty: "Nenhum ticket foi criado hoje.",
          operatorsLoading: "Carregando a atividade dos operadores…",
          operatorsError: "Não foi possível carregar a atividade dos operadores.",
          operatorsEmpty: "Não há atividade de operadores para exibir.",
        },
        messages: {
          inAttendance: {
            title: "Em Atendimento"
          },
          waiting: {
            title: "Aguardando"
          },
          closed: {
            title: "Finalizado"
          }
        }
      },
      connections: {
        status: { CONNECTED: "Conectado", DISCONNECTED: "Desconectado", OPENING: "Conectando", PAIRING: "Pareando", TIMEOUT: "Tempo esgotado", qrcode: "Aguardando leitura do QR", unknown: "Desconhecido" },
        title: "Conexões",
        toasts: {
          deleted: "Conexão com o WhatsApp excluída com sucesso!",
        },
        confirmationModal: {
          deleteTitle: "Deletar",
          deleteMessage: "Você tem certeza? Essa ação não pode ser revertida.",
          disconnectTitle: "Desconectar",
          disconnectMessage:
            "Tem certeza? Você precisará ler o QR Code novamente.",
        },
        buttons: {
          add: "Adicionar WhatsApp",
          disconnect: "desconectar",
          tryAgain: "Tentar novamente",
          qrcode: "QR CODE",
          newQr: "Novo QR CODE",
          connecting: "Conectando",
        },
        toolTips: {
          disconnected: {
            title: "Falha ao iniciar sessão do WhatsApp",
            content:
              "Certifique-se de que seu celular esteja conectado à internet e tente novamente, ou solicite um novo QR Code",
          },
          qrcode: {
            title: "Esperando leitura do QR Code",
            content:
              "Clique no botão 'QR CODE' e leia o QR Code com o seu celular para iniciar a sessão",
          },
          connected: {
            title: "Conexão estabelecida!",
          },
          timeout: {
            title: "A conexão com o celular foi perdida",
            content:
              "Certifique-se de que seu celular esteja conectado à internet e o WhatsApp esteja aberto, ou clique no botão 'Desconectar' para obter um novo QR Code",
          },
        },
        table: {
          name: "Nome",
          status: "Status",
          lastUpdate: "Última atualização",
          default: "Padrão",
          actions: "Ações",
          session: "Sessão",
        },
      },
      whatsappModal: {
        title: {
          add: "Adicionar WhatsApp",
          edit: "Editar WhatsApp",
        },
        form: {
          name: "Nome",
          default: "Padrão",
          farewellMessage: "Mensagem de despedida"
        },
        buttons: {
          okAdd: "Adicionar",
          okEdit: "Salvar",
          cancel: "Cancelar",
        },
        success: "WhatsApp salvo com sucesso.",
      },
      qrCode: {
        message: "Leia o QrCode para iniciar a sessão",
        title: "Escanear código QR do WhatsApp",
        waiting: "Aguardando código QR…",
      },
      contacts: {
        title: "Contatos",
        toasts: {
          deleted: "Contato excluído com sucesso!",
        },
        searchPlaceholder: "Pesquisar...",
        confirmationModal: {
          deleteTitle: "Deletar ",
          importTitlte: "Importar contatos",
          deleteMessage:
            "Tem certeza que deseja deletar este contato? Todos os tickets relacionados serão perdidos.",
          importMessage: "Deseja importas todos os contatos do telefone?",
        },
        buttons: {
          import: "Importar Contatos",
          add: "Adicionar Contato",
        },
        table: {
          name: "Nome",
          whatsapp: "WhatsApp",
          email: "Email",
          actions: "Ações",
        },
      },
      contactModal: {
        title: {
          add: "Adicionar contato",
          edit: "Editar contato",
        },
        form: {
          mainInfo: "Dados do contato",
          extraInfo: "Informações adicionais",
          name: "Nome",
          number: "Número do Whatsapp",
          email: "Email",
          emailPlaceholder: "Endereço de e-mail",
          extraName: "Nome do campo",
          extraValue: "Valor",
        },
        buttons: {
          addExtraInfo: "Adicionar informação",
          okAdd: "Adicionar",
          okEdit: "Salvar",
          cancel: "Cancelar",
        },
        success: "Contato salvo com sucesso.",
      },
      quickAnswersModal: {
        title: {
          add: "Adicionar Resposta Rápida",
          edit: "Editar Resposta Rápida",
        },
        form: {
          shortcut: "Atalho",
          message: "Resposta Rápida",
        },
        buttons: {
          okAdd: "Adicionar",
          okEdit: "Salvar",
          cancel: "Cancelar",
        },
        success: "Resposta Rápida salva com sucesso.",
      },
      queueModal: {
        title: {
          add: "Adicionar fila",
          edit: "Editar fila",
        },
        form: {
          name: "Nome",
          color: "Cor",
          greetingMessage: "Mensagem de saudação",
        },
        buttons: {
          okAdd: "Adicionar",
          okEdit: "Salvar",
          cancel: "Cancelar",
        },
        success: "Fila salva com sucesso",
      },
      userModal: {
        title: {
          add: "Adicionar usuário",
          edit: "Editar usuário",
        },
        form: {
          name: "Nome",
          email: "Email",
          password: "Senha",
          profile: "Perfil",
          whatsapp: "Conexão Padrão",
        },
        buttons: {
          okAdd: "Adicionar",
          okEdit: "Salvar",
          cancel: "Cancelar",
        },
        success: "Usuário salvo com sucesso.",
        passwordVisibility: "Alternar visibilidade da senha",
      },
      chat: {
        conversation: "Conversa",
        backToInbox: "Voltar à caixa de entrada",
        ticketViews: "Visualizações de tickets",
        noTicketMessage: "Selecione um ticket para começar a conversar.",
      },
      ticketsManager: {
        buttons: {
          newTicket: "Novo",
          newConversation: "Nova conversa",
        },
      },
      ticketsQueueSelect: {
        placeholder: "Filas",
      },
      tickets: {
        toasts: {
          deleted: "O ticket que você estava foi deletado.",
          deleteSuccess: "Ticket excluído com sucesso.",
        },
        notification: {
          message: "Mensagem de",
        },
        tabs: {
          open: { title: "Inbox" },
          closed: { title: "Resolvidos" },
          search: { title: "Busca" },
        },
        search: {
          placeholder: "Buscar tickets e mensagens",
        },
        buttons: {
          showAll: "Todos",
        },
      },
      transferTicketModal: {
        title: "Transferir Ticket",
        fieldLabel: "Digite para buscar usuários",
        fieldQueueLabel: "Transferir para fila",
        fieldConnectionLabel: "Transferir para conexão",
        fieldQueuePlaceholder: "Selecione uma fila",
        fieldConnectionPlaceholder: "Selecione uma conexão",
        noOptions: "Nenhum usuário encontrado com esse nome",
        buttons: {
          ok: "Transferir",
          cancel: "Cancelar",
        },
      },
      ticketsList: {
        pendingHeader: "Aguardando",
        assignedHeader: "Atendendo",
        noTicketsTitle: "Nenhum ticket",
        noTicketsMessage: "Os tickets desta visualização aparecem aqui.",
        noSearchTitle: "Buscar tickets",
        noSearchMessage: "Busque pelo contato, telefone ou texto da mensagem.",
        noResultsTitle: "Nenhum ticket encontrado",
        noResultsMessage: "Tente outra busca ou altere o filtro de filas.",
        loading: "Carregando tickets",
        noQueue: "Sem fila",
        assignedToYou: "Você",
        assigned: "Atribuído",
        unassigned: "Sem responsável",
        unread: "Não lidas: {{count}}",
        connectionTitle: "Conexão que está sendo utilizada atualmente.",
        buttons: {
          accept: "Aceitar",
        },
      },
      newTicketModal: {
        title: "Criar Ticket",
        fieldLabel: "Digite para pesquisar o contato",
        add: "Adicionar",
        buttons: {
          ok: "Salvar",
          cancel: "Cancelar",
        },
      },
      mainDrawer: {
        navigation: "Navegação do espaço de trabalho",
        menu: "Menu",
        closeNavigation: "Fechar menu",
        collapseNavigation: "Recolher barra lateral",
        expandNavigation: "Expandir barra lateral",
        skip: "Pular para o conteúdo",
        listItems: {
          dashboard: "Dashboard",
          connections: "Conexões",
          tickets: "Tickets",
          contacts: "Contatos",
          quickAnswers: "Respostas Rápidas",
          queues: "Filas",
          administration: "Administração",
          users: "Usuários",
          settings: "Configurações",
        },
        appBar: {
          darkMode: "Modo escuro",
          account: "Conta",
          user: {
            profile: "Perfil",
            logout: "Sair",
          },
        },
      },
      notifications: {
        open: "Abrir notificações",
        noTickets: "Nenhuma notificação.",
      },
      queues: {
        title: "Filas",
        toasts: { deleted: "Fila excluída com sucesso!" },
        table: {
          name: "Nome",
          color: "Cor",
          greeting: "Mensagem de saudação",
          actions: "Ações",
        },
        buttons: {
          add: "Adicionar fila",
        },
        confirmationModal: {
          deleteTitle: "Excluir",
          deleteMessage:
            "Você tem certeza? Essa ação não pode ser revertida! Os tickets dessa fila continuarão existindo, mas não terão mais nenhuma fila atribuída.",
        },
      },
      queueSelect: {
        inputLabel: "Filas",
      },
      quickAnswers: {
        title: "Respostas Rápidas",
        table: {
          shortcut: "Atalho",
          message: "Resposta Rápida",
          actions: "Ações",
        },
        buttons: {
          add: "Adicionar Resposta Rápida",
        },
        toasts: {
          deleted: "Resposta Rápida excluída com sucesso.",
        },
        searchPlaceholder: "Pesquisar...",
        confirmationModal: {
          deleteTitle:
            "Você tem certeza que quer excluir esta Resposta Rápida: ",
          deleteMessage: "Esta ação não pode ser revertida.",
        },
      },
      users: {
        title: "Usuários",
        table: {
          name: "Nome",
          email: "Email",
          profile: "Perfil",
          whatsapp: "Conexão Padrão",
          actions: "Ações",
        },
        buttons: {
          add: "Adicionar usuário",
        },
        toasts: {
          deleted: "Usuário excluído com sucesso.",
        },
        confirmationModal: {
          deleteTitle: "Excluir",
          deleteMessage:
            "Todos os dados do usuário serão perdidos. Os tickets abertos deste usuário serão movidos para a fila.",
        },
      },
      settings: {
        success: "Configurações salvas com sucesso.",
        title: "Configurações",
        loading: "Carregando configurações…",
        denied: "Somente administradores podem ver as configurações.",
        loadError: "Não foi possível carregar as configurações.",
        sections: { account: "Criação de contas", integration: "API de integração", reply: "Resposta fora do horário", hours: "Horário de atendimento" },
        fields: {
          token: "Token da API", autoReply: "Resposta automática", replyMessage: "Mensagem de resposta",
          start: "Início (HH:mm)", end: "Fim (HH:mm)", days: "Dias úteis", offset: "Diferença para UTC (minutos)",
          daysHelp: "Separe os dias com vírgulas. 0 é domingo e 6 é sábado.",
          offsetHelp: "Use 420 para UTC+7 ou -60 para UTC-1.",
        },
        settings: {
          userCreation: {
            name: "Criação de usuário",
            options: {
              enabled: "Ativado",
              disabled: "Desativado",
            },
          },
        },
      },
      messagesList: {
        header: {
          assignedTo: "Atribuído à:",
          unassigned: "Sem responsável",
          status: { open: "Aberto", pending: "Pendente", closed: "Resolvido" },
          buttons: {
            return: "Retornar",
            resolve: "Resolver",
            reopen: "Reabrir",
            accept: "Aceitar",
          },
        },
        ack: { pending: "Enviando", sent: "Enviada", acknowledged: "Confirmada", read: "Lida" },
        media: { openLocation: "Abrir localização", startChat: "Conversar", download: "Baixar" },
      },
      messagesInput: {
        actions: "Ações da mensagem",
        placeholderOpen: "Digite uma mensagem ou tecle ''/'' para utilizar as respostas rápidas cadastrada",
        placeholderClosed:
          "Reabra ou aceite esse ticket para enviar uma mensagem.",
        signMessage: "Assinar",
        signOn: "Assinar: sim",
        signOff: "Assinar: não",
        editor: "Mensagem",
        emoji: "Emoji",
        attach: "Anexar arquivos",
        quickAnswers: "Respostas rápidas",
        cancelReply: "Cancelar resposta",
        cancelAttachment: "Cancelar anexo",
        sendAttachment: "Enviar anexo",
        record: "Gravar áudio",
        cancelRecording: "Cancelar gravação",
        sendRecording: "Enviar gravação",
        send: "Enviar mensagem",
        sending: "Enviando",
        recordingReady: "Gravação pronta",
        recordingTooShort: "A gravação é curta demais para enviar.",
        deliveryUnknown: "Não foi possível confirmar o envio. Confira a conversa antes de reenviar.",
      },
      contactDrawer: {
        header: "Dados do contato",
        buttons: {
          close: "Fechar dados do contato",
          edit: "Editar contato",
        },
        extraInfo: "Outras informações",
        ticket: "Dados do chamado",
        ticketNumber: "Número do chamado",
        status: "Status",
        queue: "Fila",
        assignee: "Responsável",
        removeAttribute: "Remover campo de informação {{index}}",
      },
      ticketOptionsMenu: {
        actions: "Ações",
        delete: "Deletar",
        transfer: "Transferir",
        confirmationModal: {
          title: "Deletar o ticket #",
          titleFrom: "do contato",
          message:
            "Atenção! Todas as mensagens relacionadas ao ticket serão perdidas.",
        },
        buttons: {
          delete: "Excluir",
          cancel: "Cancelar",
        },
      },
      confirmationModal: {
        buttons: {
          confirm: "Ok",
          cancel: "Cancelar",
        },
      },
      messageOptionsMenu: {
        delete: "Deletar",
        reply: "Responder",
        retryMedia: "Tentar baixar mídia novamente",
        retryingMedia: "Baixando mídia…",
        addReaction: "Reagir com",
        changeReaction: "Mudar reação para",
        removeReaction: "Remover sua reação",
        sendingReaction: "Enviando reação…",
        ownReaction: "Você",
        confirmationModal: {
          title: "Apagar mensagem?",
          message: "Esta ação não pode ser revertida.",
        },
        options: "Opções da mensagem",
      },
      backendErrors: {
        ERR_NO_OTHER_WHATSAPP: "Deve haver pelo menos um WhatsApp padrão.",
        ERR_NO_DEF_WAPP_FOUND:
          "Nenhum WhatsApp padrão encontrado. Verifique a página de conexões.",
        ERR_WAPP_NOT_INITIALIZED:
          "Esta sessão do WhatsApp não foi inicializada. Verifique a página de conexões.",
        ERR_WAPP_CHECK_CONTACT:
          "Não foi possível verificar o contato do WhatsApp. Verifique a página de conexões",
        ERR_WAPP_INVALID_CONTACT: "Este não é um número de Whatsapp válido.",
        ERR_WAPP_DOWNLOAD_MEDIA:
          "Não foi possível baixar mídia do WhatsApp. Verifique a página de conexões.",
        ERR_INVALID_REACTION: "Escolha um emoji para reagir.",
        ERR_REACTION_UNAVAILABLE: "As reações não estão disponíveis para esta mensagem.",
        ERR_SENDING_REACTION: "Não foi possível enviar a reação ao WhatsApp.",
        ERR_INVALID_CREDENTIALS:
          "Erro de autenticação. Por favor, tente novamente.",
        ERR_SENDING_WAPP_MSG:
          "Erro ao enviar mensagem do WhatsApp. Verifique a página de conexões.",
        ERR_DELETE_WAPP_MSG: "Não foi possível excluir a mensagem do WhatsApp.",
        ERR_OTHER_OPEN_TICKET: "Já existe um tíquete aberto para este contato.",
        ERR_SESSION_EXPIRED: "Sessão expirada. Por favor entre.",
        ERR_USER_CREATION_DISABLED:
          "A criação do usuário foi desabilitada pelo administrador.",
        ERR_NO_PERMISSION: "Você não tem permissão para acessar este recurso.",
        MEDIA_RETRY_NOT_AVAILABLE: "Não é possível recuperar a mídia desta mensagem.",
        MEDIA_RETRY_EXPIRED: "A recuperação expirou. Peça para reenviar a mídia.",
        MEDIA_RETRY_IN_PROGRESS: "Esta mídia já está sendo baixada.",
        MEDIA_RETRY_TIMEOUT: "O download demorou demais. Tente novamente.",
        MEDIA_RETRY_FAILED: "Falha ao baixar a mídia. Tente novamente ou peça para reenviar.",
        ERR_DUPLICATED_CONTACT: "Já existe um contato com este número.",
        ERR_NO_SETTING_FOUND: "Nenhuma configuração encontrada com este ID.",
        ERR_NO_CONTACT_FOUND: "Nenhum contato encontrado com este ID.",
        ERR_NO_TICKET_FOUND: "Nenhum tíquete encontrado com este ID.",
        ERR_NO_USER_FOUND: "Nenhum usuário encontrado com este ID.",
        ERR_NO_WAPP_FOUND: "Nenhum WhatsApp encontrado com este ID.",
        ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED: "Conexão local encerrada. O WhatsApp não confirmou a desvinculação.",
        ERR_CREATING_MESSAGE: "Erro ao criar mensagem no banco de dados.",
        ERR_CREATING_TICKET: "Erro ao criar tíquete no banco de dados.",
        ERR_FETCH_WAPP_MSG:
          "Erro ao buscar a mensagem no WhtasApp, talvez ela seja muito antiga.",
        ERR_QUEUE_COLOR_ALREADY_EXISTS:
          "Esta cor já está em uso, escolha outra.",
        ERR_WAPP_GREETING_REQUIRED:
          "A mensagem de saudação é obrigatório quando há mais de uma fila.",
      },
    },
  },
};

export { messages };

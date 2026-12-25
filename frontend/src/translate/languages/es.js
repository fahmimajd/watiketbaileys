const messages = {
  es: {
    translations: {
      validation: {
        required: "Campo obligatorio",
        tooShort: "¡Demasiado corto!",
        tooLong: "¡Demasiado largo!",
        email: "Correo electrónico no válido",
        colorRequired: "El color es obligatorio",
      },
      roles: {
        admin: "Administrador",
        user: "Usuario",
      },
      errors: { generic: "¡Se produjo un error!" },
      routeLoad: { loading: "Cargando página…", error: "No se pudo cargar esta página.", reload: "Recargar página" },
      media: {
        image: "imagen",
        openPreview: "Abrir vista previa de la imagen",
        preview: "Vista previa de la imagen",
        imageLoading: "Cargando imagen…",
        imageError: "No se pudo cargar la imagen.",
        rotateLeft: "Girar a la izquierda",
        rotateRight: "Girar a la derecha",
        zoomIn: "Acercar",
        zoomOut: "Alejar",
        downloadOriginal: "Descargar original",
        downloadRotated: "Descargar imagen girada",
        preparingDownload: "Preparando la descarga…",
        downloadRotatedError: "No se pudo descargar la imagen girada. Vuelve a intentarlo o descarga la original.",
        closePreview: "Cerrar",
      },
      toast: { close: "cerrar" },
      autocomplete: {
        loading: "Cargando…",
        noOptions: "No hay opciones",
        clear: "Borrar",
        open: "Abrir",
        close: "Cerrar",
      },
      emojiPicker: {
        title: "Selector de emojis",
        search: "Buscar",
        clear: "Borrar",
        notfound: "No se encontraron emojis",
        categorieslabel: "Categorías de emojis",
        categories: {
          search: "Resultados de búsqueda",
          recent: "Más usados",
          people: "Caras y personas",
          nature: "Animales y naturaleza",
          foods: "Comida y bebida",
          activity: "Actividades",
          places: "Viajes y lugares",
          objects: "Objetos",
          symbols: "Símbolos",
          flags: "Banderas",
          custom: "Personalizados",
        },
      },
      management: {
        search: "Buscar registros",
        avatar: "Avatar",
        openChat: "Abrir chat",
        edit: "Editar",
        delete: "Eliminar",
        loading: "Cargando registros…",
        empty: "No se encontraron registros.",
        loadError: "No se pudieron cargar los registros.",
        scrollHint: "Desplázate hacia los lados para ver más columnas.",
      },
      signup: {
        title: "Registro",
        toasts: {
          success:
            "¡El usuario ha sido creado satisfactoriamente! ¡Ahora inicia sesión!",
          fail: "Error creando el usuario. Verifica la data reportada.",
        },
        form: {
          name: "Nombre",
          email: "Correo Electrónico",
          password: "Contraseña",
        },
        buttons: {
          submit: "Regístrate",
          submitting: "Registrando…",
          login: "¿Ya tienes una cuenta? ¡Inicia sesión!",
        },
      },
      login: {
        title: "Inicio de Sesión",
        form: {
          email: "Correo Electrónico",
          password: "Contraseña",
        },
        buttons: {
          submit: "Ingresa",
          submitting: "Iniciando sesión…",
          register: "¿No tienes cuenta? ¡Regístrate!",
        },
      },
      auth: {
        showPassword: "Mostrar contraseña",
        toasts: {
          success: "¡Inicio de sesión exitoso!",
        },
      },
      dashboard: {
        charts: {
          hourly: "Tickets creados por hora",
          perDay: {
            title: "Tickets hoy: ",
          },
        },
        operators: {
          title: "Actividad de operadores",
          name: "Operador",
          open: "Abiertos",
          pending: "En espera",
          closed: "Cerrados",
          total: "Total",
          lastActive: "Última actividad",
        },
        states: {
          countLoading: "Cargando total…",
          countError: "No se pudo cargar el total.",
          chartLoading: "Cargando los tickets de hoy…",
          chartError: "No se pudieron cargar los tickets de hoy.",
          chartEmpty: "Hoy no se han creado tickets.",
          operatorsLoading: "Cargando la actividad de los operadores…",
          operatorsError: "No se pudo cargar la actividad de los operadores.",
          operatorsEmpty: "No hay actividad de operadores.",
        },
        messages: {
          inAttendance: {
            title: "En servicio"
          },
          waiting: {
            title: "Esperando"
          },
          closed: {
            title: "Finalizado"
          }
        }
      },
      connections: {
        status: { CONNECTED: "Conectado", DISCONNECTED: "Desconectado", OPENING: "Conectando", PAIRING: "Vinculando", TIMEOUT: "Tiempo agotado", qrcode: "Pendiente de escanear el QR", unknown: "Desconocido" },
        title: "Conexiones",
        toasts: {
          deleted:
            "¡La conexión de WhatsApp ha sido borrada satisfactoriamente!",
        },
        confirmationModal: {
          deleteTitle: "Borrar",
          deleteMessage: "¿Estás seguro? Este proceso no puede ser revertido.",
          disconnectTitle: "Desconectar",
          disconnectMessage: "Estás seguro? Deberá volver a leer el código QR",
        },
        buttons: {
          add: "Agrega WhatsApp",
          disconnect: "Desconectar",
          tryAgain: "Inténtalo de nuevo",
          qrcode: "QR CODE",
          newQr: "Nuevo QR CODE",
          connecting: "Conectando",
        },
        toolTips: {
          disconnected: {
            title: "No se pudo iniciar la sesión de WhatsApp",
            content:
              "Asegúrese de que su teléfono celular esté conectado a Internet y vuelva a intentarlo o solicite un nuevo código QR",
          },
          qrcode: {
            title: "Esperando la lectura del código QR",
            content:
              "Haga clic en el botón 'CÓDIGO QR' y lea el Código QR con su teléfono celular para iniciar la sesión",
          },
          connected: {
            title: "Conexión establecida",
          },
          timeout: {
            title: "Se perdió la conexión con el teléfono celular",
            content:
              "Asegúrese de que su teléfono celular esté conectado a Internet y que WhatsApp esté abierto, o haga clic en el botón 'Desconectar' para obtener un nuevo código QR",
          },
        },
        table: {
          name: "Nombre",
          status: "Estado",
          lastUpdate: "Última Actualización",
          default: "Por Defecto",
          actions: "Acciones",
          session: "Sesión",
        },
      },
      whatsappModal: {
        title: {
          add: "Agrega WhatsApp",
          edit: "Edita WhatsApp",
        },
        form: {
          name: "Nombre",
          default: "Por Defecto",
          farewellMessage: "Mensaje de despedida",
        },
        buttons: {
          okAdd: "Agregar",
          okEdit: "Guardar",
          cancel: "Cancelar",
        },
        success: "WhatsApp guardado satisfactoriamente.",
      },
      qrCode: {
        message: "Lée el código QR para empezar la sesión.",
        title: "Escanear código QR de WhatsApp",
        waiting: "Esperando código QR…",
      },
      contacts: {
        title: "Contactos",
        toasts: {
          deleted: "¡Contacto borrado satisfactoriamente!",
        },
        searchPlaceholder: "Buscar...",
        confirmationModal: {
          deleteTitle: "Borrar",
          importTitlte: "Importar contactos",
          deleteMessage:
            "¿Estás seguro que deseas borrar este contacto? Todos los tickets relacionados se perderán.",
          importMessage:
            "¿Quieres importar todos los contactos desde tu teléfono?",
        },
        buttons: {
          import: "Importar Contactos",
          add: "Agregar Contacto",
        },
        table: {
          name: "Nombre",
          whatsapp: "WhatsApp",
          email: "Correo Electrónico",
          actions: "Acciones",
        },
      },
      contactModal: {
        title: {
          add: "Agregar contacto",
          edit: "Editar contacto",
        },
        form: {
          mainInfo: "Detalles del contacto",
          extraInfo: "Información adicional",
          name: "Nombre",
          number: "Número de Whatsapp",
          email: "Correo Electrónico",
          emailPlaceholder: "Dirección de correo electrónico",
          extraName: "Nombre del Campo",
          extraValue: "Valor",
        },
        buttons: {
          addExtraInfo: "Agregar información",
          okAdd: "Agregar",
          okEdit: "Guardar",
          cancel: "Cancelar",
        },
        success: "Contacto guardado satisfactoriamente.",
      },
      quickAnswersModal: {
        title: {
          add: "Agregar respuesta rápida",
          edit: "Editar respuesta rápida",
        },
        form: {
          shortcut: "Atajo",
          message: "Respuesta rápida",
        },
        buttons: {
          okAdd: "Agregar",
          okEdit: "Guardar",
          cancel: "Cancelar",
        },
        success: "Respuesta rápida guardada correctamente.",
      },
      queueModal: {
        title: {
          add: "Agregar cola",
          edit: "Editar cola",
        },
        form: {
          name: "Nombre",
          color: "Color",
          greetingMessage: "Mensaje de saludo",
        },
        buttons: {
          okAdd: "Añadir",
          okEdit: "Ahorrar",
          cancel: "Cancelar",
        },
        success: "Cola guardada correctamente",
      },
      userModal: {
        title: {
          add: "Agregar usuario",
          edit: "Editar usuario",
        },
        form: {
          name: "Nombre",
          email: "Correo Electrónico",
          password: "Contraseña",
          profile: "Perfil",
          whatsapp: "Conexión estándar",
        },
        buttons: {
          okAdd: "Agregar",
          okEdit: "Guardar",
          cancel: "Cancelar",
        },
        success: "Usuario guardado satisfactoriamente.",
        passwordVisibility: "Cambiar la visibilidad de la contraseña",
      },
      chat: {
        conversation: "Conversación",
        backToInbox: "Volver a la bandeja",
        ticketViews: "Vistas de tickets",
        noTicketMessage: "Selecciona un ticket para empezar a chatear.",
      },
      ticketsManager: {
        buttons: {
          newTicket: "Nuevo",
          newConversation: "Nueva conversación",
        },
      },
      ticketsQueueSelect: {
        placeholder: "Colas",
      },
      tickets: {
        toasts: {
          deleted: "El ticket en el que estabas ha sido borrado.",
          deleteSuccess: "Ticket eliminado correctamente.",
        },
        notification: {
          message: "Mensaje de",
        },
        tabs: {
          open: { title: "Bandeja" },
          closed: { title: "Resueltos" },
          search: { title: "Buscar" },
        },
        search: {
          placeholder: "Buscar tickets y mensajes.",
        },
        buttons: {
          showAll: "Todos",
        },
      },
      transferTicketModal: {
        title: "Transferir Ticket",
        fieldLabel: "Escriba para buscar usuarios",
        fieldQueueLabel: "Transferir a la cola",
        fieldConnectionLabel: "Transferir to conexión",
        fieldQueuePlaceholder: "Seleccione una cola",
        fieldConnectionPlaceholder: "Seleccione una conexión",
        noOptions: "No se encontraron usuarios con ese nombre",
        buttons: {
          ok: "Transferir",
          cancel: "Cancelar",
        },
      },
      ticketsList: {
        pendingHeader: "Cola",
        assignedHeader: "Trabajando en",
        noTicketsTitle: "No hay tickets",
        connectionTitle: "Conexión que se está utilizando actualmente.",
        noTicketsMessage: "Aquí aparecerán los tickets de esta vista.",
        noSearchTitle: "Buscar tickets",
        noSearchMessage: "Busca por contacto, teléfono o texto del mensaje.",
        noResultsTitle: "No hay tickets que coincidan",
        noResultsMessage: "Prueba otra búsqueda o cambia el filtro de colas.",
        loading: "Cargando tickets",
        noQueue: "Sin cola",
        assignedToYou: "Tú",
        assigned: "Asignado",
        unassigned: "Sin asignar",
        unread: "Sin leer: {{count}}",
        buttons: {
          accept: "Acceptar",
        },
      },
      newTicketModal: {
        title: "Crear Ticket",
        fieldLabel: "Escribe para buscar un contacto",
        add: "Añadir",
        buttons: {
          ok: "Guardar",
          cancel: "Cancelar",
        },
      },
      mainDrawer: {
        navigation: "Navegación del espacio de trabajo",
        menu: "Menú",
        closeNavigation: "Cerrar menú",
        collapseNavigation: "Contraer barra lateral",
        expandNavigation: "Expandir barra lateral",
        skip: "Saltar al contenido",
        listItems: {
          dashboard: "Dashboard",
          connections: "Conexiones",
          tickets: "Tickets",
          contacts: "Contactos",
          quickAnswers: "Respuestas rápidas",
          queues: "Linhas",
          administration: "Administración",
          users: "Usuarios",
          settings: "Configuración",
        },
        appBar: {
          darkMode: "Modo oscuro",
          account: "Cuenta",
          user: {
            profile: "Perfil",
            logout: "Cerrar Sesión",
          },
        },
      },
      notifications: {
        open: "Abrir notificaciones",
        noTickets: "Sin notificaciones.",
      },
      queues: {
        title: "Linhas",
        toasts: { deleted: "¡Cola eliminada correctamente!" },
        table: {
          name: "Nombre",
          color: "Color",
          greeting: "Mensaje de saludo",
          actions: "Comportamiento",
        },
        buttons: {
          add: "Agregar cola",
        },
        confirmationModal: {
          deleteTitle: "Eliminar",
          deleteMessage:
            "¿Estás seguro? ¡Esta acción no se puede revertir! Los tickets en esa cola seguirán existiendo, pero ya no tendrán ninguna cola asignada.",
        },
      },
      queueSelect: {
        inputLabel: "Linhas",
      },
      quickAnswers: {
        title: "Respuestas rápidas",
        table: {
          shortcut: "Atajo",
          message: "Respuesta rápida",
          actions: "Acciones",
        },
        buttons: {
          add: "Agregar respuesta rápida",
        },
        toasts: {
          deleted: "Respuesta rápida eliminada correctamente",
        },
        searchPlaceholder: "Buscar ...",
        confirmationModal: {
          deleteTitle:
            "¿Está seguro de que desea eliminar esta respuesta rápida?",
          deleteMessage: "Esta acción no se puede deshacer.",
        },
      },
      users: {
        title: "Usuarios",
        table: {
          name: "Nombre",
          email: "Correo Electrónico",
          profile: "Perfil",
          whatsapp: "Conexión estándar",
          actions: "Acciones",
        },
        buttons: {
          add: "Agregar usuario",
        },
        toasts: {
          deleted: "Usuario borrado satisfactoriamente.",
        },
        confirmationModal: {
          deleteTitle: "Borrar",
          deleteMessage:
            "Toda la información del usuario se perderá. Los tickets abiertos de los usuarios se moverán a la cola.",
        },
      },
      settings: {
        success: "Configuración guardada satisfactoriamente.",
        title: "Configuración",
        loading: "Cargando la configuración…",
        denied: "Solo los administradores pueden ver la configuración.",
        loadError: "No se pudo cargar la configuración.",
        sections: { account: "Creación de cuentas", integration: "API de integración", reply: "Respuesta fuera de horario", hours: "Horario de atención" },
        fields: {
          token: "Token de API", autoReply: "Respuesta automática", replyMessage: "Mensaje de respuesta",
          start: "Inicio (HH:mm)", end: "Fin (HH:mm)", days: "Días laborables", offset: "Diferencia con UTC (minutos)",
          daysHelp: "Separa los días con comas. El 0 es domingo y el 6 es sábado.",
          offsetHelp: "Usa 420 para UTC+7 o -60 para UTC-1.",
        },
        settings: {
          userCreation: {
            name: "Creación de usuarios",
            options: {
              enabled: "Habilitado",
              disabled: "Deshabilitado",
            },
          },
        },
      },
      messagesList: {
        header: {
          assignedTo: "Asignado a:",
          unassigned: "Sin asignar",
          status: { open: "Abierto", pending: "Pendiente", closed: "Resuelto" },
          buttons: {
            return: "Devolver",
            resolve: "Resolver",
            reopen: "Reabrir",
            accept: "Aceptar",
          },
        },
        ack: { pending: "Enviando", sent: "Enviado", acknowledged: "Confirmado", read: "Leído" },
        media: { openLocation: "Abrir ubicación", startChat: "Iniciar chat", download: "Descargar" },
      },
      messagesInput: {
        actions: "Acciones del mensaje",
        placeholderOpen: "Escriba un mensaje o presione '' / '' para usar las respuestas rápidas registradas",
        placeholderClosed:
          "Vuelva a abrir o acepte este ticket para enviar un mensaje.",
        signMessage: "Firmar",
        signOn: "Firmar: sí",
        signOff: "Firmar: no",
        editor: "Mensaje",
        emoji: "Emoji",
        attach: "Adjuntar archivos",
        quickAnswers: "Respuestas rápidas",
        cancelReply: "Cancelar respuesta",
        cancelAttachment: "Cancelar adjunto",
        sendAttachment: "Enviar adjunto",
        record: "Grabar audio",
        cancelRecording: "Cancelar grabación",
        sendRecording: "Enviar grabación",
        send: "Enviar mensaje",
        sending: "Enviando",
        recordingReady: "Grabación lista",
        recordingTooShort: "La grabación es demasiado corta para enviarla.",
        deliveryUnknown: "No se pudo confirmar el envío. Revise la conversación antes de volver a enviar.",
      },
      contactDrawer: {
        header: "Detalles del contacto",
        buttons: {
          close: "Cerrar detalles del contacto",
          edit: "Editar contacto",
        },
        extraInfo: "Otra información",
        ticket: "Detalles del ticket",
        ticketNumber: "Número de ticket",
        status: "Estado",
        queue: "Cola",
        assignee: "Asignado a",
        removeAttribute: "Quitar campo de información {{index}}",
      },
      ticketOptionsMenu: {
        actions: "Acciones",
        delete: "Borrar",
        transfer: "Transferir",
        confirmationModal: {
          title: "¿Borrar ticket #",
          titleFrom: "del contacto ",
          message:
            "¡Atención! Todos los mensajes Todos los mensajes relacionados con el ticket se perderán.",
        },
        buttons: {
          delete: "Borrar",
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
        delete: "Borrar",
        reply: "Responder",
        retryMedia: "Reintentar descarga del archivo",
        retryingMedia: "Descargando archivo…",
        addReaction: "Reaccionar con",
        changeReaction: "Cambiar reacción a",
        removeReaction: "Quitar tu reacción",
        sendingReaction: "Enviando reacción…",
        ownReaction: "Tú",
        confirmationModal: {
          title: "¿Borrar mensaje?",
          message: "Esta acción no puede ser revertida.",
        },
        options: "Opciones del mensaje",
      },
      backendErrors: {
        ERR_NO_OTHER_WHATSAPP:
          "Debe haber al menos una conexión de WhatsApp predeterminada.",
        ERR_NO_DEF_WAPP_FOUND:
          "No se encontró WhatsApp predeterminado. Verifique la página de conexiones.",
        ERR_WAPP_NOT_INITIALIZED:
          "Esta sesión de WhatsApp no ​​está inicializada. Verifique la página de conexiones.",
        ERR_WAPP_CHECK_CONTACT:
          "No se pudo verificar el contacto de WhatsApp. Verifique la página de conexiones.",
        ERR_WAPP_INVALID_CONTACT: "Este no es un número de whatsapp válido.",
        ERR_WAPP_DOWNLOAD_MEDIA:
          "No se pudieron descargar los medios de WhatsApp. Verifique la página de conexiones.",
        ERR_INVALID_REACTION: "Elige un emoji para reaccionar.",
        ERR_REACTION_UNAVAILABLE: "Las reacciones no están disponibles para este mensaje.",
        ERR_SENDING_REACTION: "No se pudo enviar la reacción a WhatsApp.",
        ERR_INVALID_CREDENTIALS: "Error de autenticación. Vuelva a intentarlo.",
        ERR_SENDING_WAPP_MSG:
          "Error al enviar el mensaje de WhatsApp. Verifique la página de conexiones.",
        ERR_DELETE_WAPP_MSG: "No se pudo borrar el mensaje de WhatsApp.",
        ERR_OTHER_OPEN_TICKET: "Ya hay un ticket abierto para este contacto.",
        ERR_SESSION_EXPIRED: "Sesión caducada. Inicie sesión.",
        ERR_USER_CREATION_DISABLED:
          "La creación de usuarios fue deshabilitada por el administrador.",
        ERR_NO_PERMISSION: "No tienes permiso para acceder a este recurso.",
        MEDIA_RETRY_NOT_AVAILABLE: "No se puede recuperar el archivo de este mensaje.",
        MEDIA_RETRY_EXPIRED: "La recuperación caducó. Pide que envíen el archivo de nuevo.",
        MEDIA_RETRY_IN_PROGRESS: "Ya se está descargando este archivo.",
        MEDIA_RETRY_TIMEOUT: "La descarga agotó el tiempo de espera. Inténtalo de nuevo.",
        MEDIA_RETRY_FAILED: "No se pudo descargar el archivo. Inténtalo de nuevo o pide que lo reenvíen.",
        ERR_DUPLICATED_CONTACT: "Ya existe un contacto con este número.",
        ERR_NO_SETTING_FOUND:
          "No se encontró ninguna configuración con este ID.",
        ERR_NO_CONTACT_FOUND: "No se encontró ningún contacto con este ID.",
        ERR_NO_TICKET_FOUND: "No se encontró ningún ticket con este ID.",
        ERR_NO_USER_FOUND: "No se encontró ningún usuario con este ID.",
        ERR_NO_WAPP_FOUND: "No se encontró WhatsApp con este ID.",
        ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED: "Conexión local cerrada. WhatsApp no confirmó la desvinculación.",
        ERR_CREATING_MESSAGE: "Error al crear el mensaje en la base de datos.",
        ERR_CREATING_TICKET: "Error al crear el ticket en la base de datos.",
        ERR_FETCH_WAPP_MSG:
          "Error al obtener el mensaje en WhtasApp, tal vez sea demasiado antiguo.",
        ERR_QUEUE_COLOR_ALREADY_EXISTS:
          "Este color ya está en uso, elija otro.",
        ERR_WAPP_GREETING_REQUIRED:
          "El mensaje de saludo es obligatorio cuando hay más de una cola.",
      },
    },
  },
};

export { messages };

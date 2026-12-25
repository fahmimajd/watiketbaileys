const messages = {
  en: {
    translations: {
      validation: {
        required: "Required",
        tooShort: "Too Short!",
        tooLong: "Too Long!",
        email: "Invalid email",
        colorRequired: "color is a required field",
      },
      roles: {
        admin: "Admin",
        user: "User",
      },
      errors: { generic: "An error occurred!" },
      routeLoad: { loading: "Loading page…", error: "Could not load this page.", reload: "Reload page" },
      media: {
        image: "image",
        openPreview: "Open image preview",
        preview: "Image preview",
        imageLoading: "Loading image…",
        imageError: "Could not load the image.",
        rotateLeft: "Rotate left",
        rotateRight: "Rotate right",
        zoomIn: "Zoom in",
        zoomOut: "Zoom out",
        downloadOriginal: "Download original",
        downloadRotated: "Download rotated image",
        preparingDownload: "Preparing download…",
        downloadRotatedError: "Could not download the rotated image. Try again or download the original.",
        closePreview: "Close",
      },
      toast: { close: "close" },
      autocomplete: {
        loading: "Loading…",
        noOptions: "No options",
        clear: "Clear",
        open: "Open",
        close: "Close",
      },
      emojiPicker: {
        title: "Emoji Mart™",
        search: "Search",
        clear: "Clear",
        notfound: "No Emoji Found",
        categorieslabel: "Emoji categories",
        categories: {
          search: "Search Results",
          recent: "Frequently Used",
          people: "Smileys & People",
          nature: "Animals & Nature",
          foods: "Food & Drink",
          activity: "Activity",
          places: "Travel & Places",
          objects: "Objects",
          symbols: "Symbols",
          flags: "Flags",
          custom: "Custom",
        },
      },
      management: {
        search: "Search records",
        avatar: "Avatar",
        openChat: "Open chat",
        edit: "Edit",
        delete: "Delete",
        loading: "Loading records…",
        empty: "No records found.",
        loadError: "Could not load records.",
        scrollHint: "Scroll sideways to see more columns.",
      },
      signup: {
        title: "Sign up",
        toasts: {
          success: "User created successfully! Please login!",
          fail: "Error creating user. Check the reported data.",
        },
        form: {
          name: "Name",
          email: "Email",
          password: "Password",
        },
        buttons: {
          submit: "Register",
          submitting: "Registering…",
          login: "Already have an account? Log in!",
        },
      },
      login: {
        title: "Login",
        form: {
          email: "Email",
          password: "Password",
        },
        buttons: {
          submit: "Enter",
          submitting: "Signing in…",
          register: "Don't have an account? Register!",
        },
      },
      auth: {
        showPassword: "Show password",
        toasts: {
          success: "Login successfully!",
        },
      },
      dashboard: {
        charts: {
          hourly: "Tickets created by hour",
          perDay: {
            title: "Tickets today: ",
          },
        },
        operators: {
          title: "Operator activity",
          name: "Operator",
          open: "Open",
          pending: "Waiting",
          closed: "Closed",
          total: "Total",
          lastActive: "Last active",
        },
        states: {
          countLoading: "Loading count…",
          countError: "Could not load count.",
          chartLoading: "Loading tickets for today…",
          chartError: "Could not load tickets for today.",
          chartEmpty: "No tickets created today.",
          operatorsLoading: "Loading operator activity…",
          operatorsError: "Could not load operator activity.",
          operatorsEmpty: "No operator activity to display.",
        },
        messages: {
          inAttendance: {
            title: "In Service"
          },
          waiting: {
            title: "Waiting"
          },
          closed: {
            title: "Closed"
          }
        }
      },
      connections: {
        title: "Connections",
        status: { CONNECTED: "Connected", DISCONNECTED: "Disconnected", OPENING: "Connecting", PAIRING: "Pairing", TIMEOUT: "Timed out", qrcode: "Waiting for QR scan", unknown: "Unknown" },
        toasts: {
          deleted: "WhatsApp connection deleted sucessfully!",
        },
        confirmationModal: {
          deleteTitle: "Delete",
          deleteMessage: "Are you sure? It cannot be reverted.",
          disconnectTitle: "Disconnect",
          disconnectMessage: "Are you sure? You'll need to read QR Code again.",
        },
        buttons: {
          add: "Add WhatsApp",
          disconnect: "Disconnect",
          tryAgain: "Try Again",
          qrcode: "QR CODE",
          newQr: "New QR CODE",
          connecting: "Connecting",
        },
        toolTips: {
          disconnected: {
            title: "Failed to start WhatsApp session",
            content:
              "Make sure your cell phone is connected to the internet and try again, or request a new QR Code",
          },
          qrcode: {
            title: "Waiting for QR Code read",
            content:
              "Click on 'QR CODE' button and read the QR Code with your cell phone to start session",
          },
          connected: {
            title: "Connection established",
          },
          timeout: {
            title: "Connection with cell phone has been lost",
            content:
              "Make sure your cell phone is connected to the internet and WhatsApp is open, or click on 'Disconnect' button to get a new QRcode",
          },
        },
        table: {
          name: "Name",
          status: "Status",
          lastUpdate: "Last Update",
          default: "Default",
          actions: "Actions",
          session: "Session",
        },
      },
      whatsappModal: {
        title: {
          add: "Add WhatsApp",
          edit: "Edit WhatsApp",
        },
        form: {
          name: "Name",
          default: "Default",
          farewellMessage: "Farewell message",
        },
        buttons: {
          okAdd: "Add",
          okEdit: "Save",
          cancel: "Cancel",
        },
        success: "WhatsApp saved successfully.",
      },
      qrCode: {
        message: "Read QrCode to start the session",
        title: "Scan WhatsApp QR code",
        waiting: "Waiting for QR code…",
      },
      contacts: {
        title: "Contacts",
        toasts: {
          deleted: "Contact deleted sucessfully!",
        },
        searchPlaceholder: "Search ...",
        confirmationModal: {
          deleteTitle: "Delete",
          importTitlte: "Import contacts",
          deleteMessage:
            "Are you sure you want to delete this contact? All related tickets will be lost.",
          importMessage: "Do you want to import all contacts from the phone?",
        },
        buttons: {
          import: "Import Contacts",
          add: "Add Contact",
        },
        table: {
          name: "Name",
          whatsapp: "WhatsApp",
          email: "Email",
          actions: "Actions",
        },
      },
      contactModal: {
        title: {
          add: "Add contact",
          edit: "Edit contact",
        },
        form: {
          mainInfo: "Contact details",
          extraInfo: "Additional information",
          name: "Name",
          number: "Whatsapp number",
          email: "Email",
          emailPlaceholder: "Email address",
          extraName: "Field name",
          extraValue: "Value",
        },
        buttons: {
          addExtraInfo: "Add information",
          okAdd: "Add",
          okEdit: "Save",
          cancel: "Cancel",
        },
        success: "Contact saved successfully.",
      },
      quickAnswersModal: {
        title: {
          add: "Add Quick Reply",
          edit: "Edit Quick Answer",
        },
        form: {
          shortcut: "Shortcut",
          message: "Quick Reply",
        },
        buttons: {
          okAdd: "Add",
          okEdit: "Save",
          cancel: "Cancel",
        },
        success: "Quick Reply saved successfully.",
      },
      queueModal: {
        title: {
          add: "Add queue",
          edit: "Edit queue",
        },
        form: {
          name: "Name",
          color: "Color",
          greetingMessage: "Greeting Message",
        },
        buttons: {
          okAdd: "Add",
          okEdit: "Save",
          cancel: "Cancel",
        },
        success: "Queue saved successfully",
      },
      userModal: {
        title: {
          add: "Add user",
          edit: "Edit user",
        },
        form: {
          name: "Name",
          email: "Email",
          password: "Password",
          profile: "Profile",
          whatsapp: "Default Connection",
        },
        buttons: {
          okAdd: "Add",
          okEdit: "Save",
          cancel: "Cancel",
        },
        success: "User saved successfully.",
        passwordVisibility: "toggle password visibility",
      },
      chat: {
        conversation: "Conversation",
        backToInbox: "Back to inbox",
        ticketViews: "Ticket views",
        noTicketMessage: "Select a ticket to start chatting.",
      },
      ticketsManager: {
        buttons: {
          newTicket: "New",
          newConversation: "New conversation",
        },
      },
      ticketsQueueSelect: {
        placeholder: "Queues",
      },
      tickets: {
        toasts: {
          deleted: "The ticket you were on has been deleted.",
          deleteSuccess: "Ticket deleted sucessfully.",
        },
        notification: {
          message: "Message from",
        },
        tabs: {
          open: { title: "Inbox" },
          closed: { title: "Resolved" },
          search: { title: "Search" },
        },
        search: {
          placeholder: "Search tickets and messages.",
        },
        buttons: {
          showAll: "All",
        },
      },
      transferTicketModal: {
        title: "Transfer Ticket",
        fieldLabel: "Type to search for users",
        fieldQueueLabel: "Transfer to queue",
        fieldConnectionLabel: "Transfer to connection",
        fieldQueuePlaceholder: "Please select a queue",
        fieldConnectionPlaceholder: "Please select a connection",
        noOptions: "No user found with this name",
        buttons: {
          ok: "Transfer",
          cancel: "Cancel",
        },
      },
      ticketsList: {
        pendingHeader: "Queue",
        assignedHeader: "Working on",
        noTicketsTitle: "No tickets",
        noTicketsMessage: "Tickets matching this view will appear here.",
        noSearchTitle: "Search tickets",
        noSearchMessage: "Search by contact, phone number, or message text.",
        noResultsTitle: "No matching tickets",
        noResultsMessage: "Try a different search or queue filter.",
        loading: "Loading tickets",
        noQueue: "No queue",
        assignedToYou: "You",
        assigned: "Assigned",
        unassigned: "Unassigned",
        unread: "Unread: {{count}}",
        connectionTitle: "Connection that is currently being used.",
        buttons: {
          accept: "Accept",
        },
      },
      newTicketModal: {
        title: "Create Ticket",
        fieldLabel: "Type to search for a contact",
        add: "Add",
        buttons: {
          ok: "Save",
          cancel: "Cancel",
        },
      },
      mainDrawer: {
        navigation: "Workspace navigation",
        menu: "Menu",
        closeNavigation: "Close menu",
        collapseNavigation: "Collapse sidebar",
        expandNavigation: "Expand sidebar",
        skip: "Skip to content",
        listItems: {
          dashboard: "Dashboard",
          connections: "Connections",
          tickets: "Tickets",
          contacts: "Contacts",
          quickAnswers: "Quick Answers",
          queues: "Queues",
          administration: "Administration",
          users: "Users",
          settings: "Settings",
        },
        appBar: {
          darkMode: "Dark mode",
          account: "Account",
          user: {
            profile: "Profile",
            logout: "Logout",
          },
        },
      },
      notifications: {
        open: "Open Notifications",
        noTickets: "No notifications.",
      },
      queues: {
        title: "Queues",
        toasts: { deleted: "Queue deleted successfully!" },
        table: {
          name: "Name",
          color: "Color",
          greeting: "Greeting message",
          actions: "Actions",
        },
        buttons: {
          add: "Add queue",
        },
        confirmationModal: {
          deleteTitle: "Delete",
          deleteMessage:
            "Are you sure? It cannot be reverted! Tickets in this queue will still exist, but will not have any queues assigned.",
        },
      },
      queueSelect: {
        inputLabel: "Queues",
      },
      quickAnswers: {
        title: "Quick Answers",
        table: {
          shortcut: "Shortcut",
          message: "Quick Reply",
          actions: "Actions",
        },
        buttons: {
          add: "Add Quick Reply",
        },
        toasts: {
          deleted: "Quick Reply deleted successfully.",
        },
        searchPlaceholder: "Search...",
        confirmationModal: {
          deleteTitle: "Are you sure you want to delete this Quick Reply: ",
          deleteMessage: "This action cannot be undone.",
        },
      },
      users: {
        title: "Users",
        table: {
          name: "Name",
          email: "Email",
          profile: "Profile",
          whatsapp: "Default Connection",
          actions: "Actions",
        },
        buttons: {
          add: "Add user",
        },
        toasts: {
          deleted: "User deleted sucessfully.",
        },
        confirmationModal: {
          deleteTitle: "Delete",
          deleteMessage:
            "All user data will be lost. Users' open tickets will be moved to queue.",
        },
      },
      settings: {
        success: "Settings saved successfully.",
        title: "Settings",
        loading: "Loading settings…",
        denied: "Only administrators can view settings.",
        loadError: "Could not load settings.",
        sections: { account: "Account creation", integration: "Integration API", reply: "Out-of-hours reply", hours: "Business hours" },
        fields: {
          token: "API token", autoReply: "Automatic reply", replyMessage: "Reply message",
          start: "Start (HH:mm)", end: "End (HH:mm)", days: "Business Days", offset: "UTC offset (minutes)",
          daysHelp: "Separate days with commas. 0 is Sunday; 6 is Saturday.",
          offsetHelp: "Use 420 for UTC+7 or -60 for UTC-1.",
        },
        settings: {
          userCreation: {
            name: "User creation",
            options: {
              enabled: "Enabled",
              disabled: "Disabled",
            },
          },
        },
      },
      messagesList: {
        header: {
          assignedTo: "Assigned to:",
          unassigned: "Unassigned",
          status: { open: "Open", pending: "Pending", closed: "Resolved" },
          buttons: {
            return: "Return",
            resolve: "Resolve",
            reopen: "Reopen",
            accept: "Accept",
          },
        },
        ack: { pending: "Sending", sent: "Sent", acknowledged: "Acknowledged", read: "Read" },
        media: { openLocation: "Open location", startChat: "Start chat", download: "Download" },
      },
      messagesInput: {
        actions: "Message actions",
        placeholderOpen: "Type a message or press ''/'' to use the registered quick responses",
        placeholderClosed: "Reopen or accept this ticket to send a message.",
        signMessage: "Sign",
        signOn: "Sign ON",
        signOff: "Sign OFF",
        editor: "Message",
        emoji: "Emoji",
        attach: "Attach files",
        quickAnswers: "Quick replies",
        cancelReply: "Cancel reply",
        cancelAttachment: "Cancel attachment",
        sendAttachment: "Send attachment",
        record: "Record audio",
        cancelRecording: "Cancel recording",
        sendRecording: "Send recording",
        send: "Send message",
        sending: "Sending",
        recordingReady: "Recording ready",
        recordingTooShort: "Recording is too short to send.",
        deliveryUnknown: "Could not confirm delivery. Check the conversation before resending.",
      },
      contactDrawer: {
        header: "Contact details",
        buttons: {
          close: "Close contact details",
          edit: "Edit contact",
        },
        extraInfo: "Other information",
        ticket: "Ticket details",
        ticketNumber: "Ticket number",
        status: "Status",
        queue: "Queue",
        assignee: "Assignee",
        removeAttribute: "Remove information field {{index}}",
      },
      ticketOptionsMenu: {
        actions: "Actions",
        delete: "Delete",
        transfer: "Transfer",
        confirmationModal: {
          title: "Delete ticket #",
          titleFrom: "from contact ",
          message: "Attention! All ticket's related messages will be lost.",
        },
        buttons: {
          delete: "Delete",
          cancel: "Cancel",
        },
      },
      confirmationModal: {
        buttons: {
          confirm: "Ok",
          cancel: "Cancel",
        },
      },
      messageOptionsMenu: {
        delete: "Delete",
        reply: "Reply",
        retryMedia: "Retry media download",
        retryingMedia: "Downloading media…",
        addReaction: "React with",
        changeReaction: "Change reaction to",
        removeReaction: "Remove your reaction",
        sendingReaction: "Sending reaction…",
        ownReaction: "You",
        confirmationModal: {
          title: "Delete message?",
          message: "This action cannot be reverted.",
        },
        options: "Message options",
      },
      backendErrors: {
        ERR_NO_OTHER_WHATSAPP:
          "There must be at lest one default WhatsApp connection.",
        ERR_NO_DEF_WAPP_FOUND:
          "No default WhatsApp found. Check connections page.",
        ERR_WAPP_NOT_INITIALIZED:
          "This WhatsApp session is not initialized. Check connections page.",
        ERR_WAPP_CHECK_CONTACT:
          "Could not check WhatsApp contact. Check connections page.",
        ERR_WAPP_INVALID_CONTACT: "This is not a valid whatsapp number.",
        ERR_WAPP_DOWNLOAD_MEDIA:
          "Could not download media from WhatsApp. Check connections page.",
        ERR_INVALID_CREDENTIALS: "Authentication error. Please try again.",
        ERR_SENDING_WAPP_MSG:
          "Error sending WhatsApp message. Check connections page.",
        ERR_DELETE_WAPP_MSG: "Couldn't delete message from WhatsApp.",
        ERR_OTHER_OPEN_TICKET:
          "There's already an open ticket for this contact.",
        ERR_SESSION_EXPIRED: "Session expired. Please login.",
        ERR_USER_CREATION_DISABLED:
          "User creation was disabled by administrator.",
        ERR_NO_PERMISSION: "You don't have permission to access this resource.",
        ERR_INVALID_REACTION: "Choose one emoji to react.",
        ERR_REACTION_UNAVAILABLE: "Reactions are unavailable for this message.",
        ERR_SENDING_REACTION: "Could not send the reaction to WhatsApp.",
        MEDIA_RETRY_NOT_AVAILABLE: "Media recovery is unavailable for this message.",
        MEDIA_RETRY_EXPIRED: "Media recovery expired. Ask the sender to resend it.",
        MEDIA_RETRY_IN_PROGRESS: "A media download is already in progress.",
        MEDIA_RETRY_TIMEOUT: "Media download timed out. Try again.",
        MEDIA_RETRY_FAILED: "Media download failed. Try again or ask the sender to resend it.",
        ERR_DUPLICATED_CONTACT: "A contact with this number already exists.",
        ERR_NO_SETTING_FOUND: "No setting found with this ID.",
        ERR_NO_CONTACT_FOUND: "No contact found with this ID.",
        ERR_NO_TICKET_FOUND: "No ticket found with this ID.",
        ERR_NO_USER_FOUND: "No user found with this ID.",
        ERR_NO_WAPP_FOUND: "No WhatsApp found with this ID.",
        ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED: "Disconnected locally. WhatsApp did not confirm unlinking.",
        ERR_CREATING_MESSAGE: "Error while creating message on database.",
        ERR_CREATING_TICKET: "Error while creating ticket on database.",
        ERR_FETCH_WAPP_MSG:
          "Error fetching the message in WhtasApp, maybe it is too old.",
        ERR_QUEUE_COLOR_ALREADY_EXISTS:
          "This color is already in use, pick another one.",
        ERR_WAPP_GREETING_REQUIRED:
          "Greeting message is required if there is more than one queue.",
      },
    },
  },
};

export { messages };

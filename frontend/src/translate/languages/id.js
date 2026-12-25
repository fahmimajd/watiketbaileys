const messages = {
  id: {
    translations: {
      routeLoad: { loading: "Memuat halaman…", error: "Halaman ini gagal dimuat.", reload: "Muat ulang halaman" },
      management: {
        search: "Cari data",
        avatar: "Foto profil",
        openChat: "Buka percakapan",
        edit: "Edit",
        delete: "Hapus",
        loading: "Memuat data…",
        empty: "Tidak ada data.",
        loadError: "Data gagal dimuat.",
        scrollHint: "Geser ke samping untuk melihat kolom lainnya.",
      },
      signup: {
        title: "Daftar",
        toasts: {
          success: "Akun berhasil dibuat. Silakan masuk.",
          fail: "Akun gagal dibuat. Periksa data yang Anda masukkan.",
        },
        form: {
          name: "Nama",
          email: "Email",
          password: "Kata sandi",
        },
        buttons: {
          submit: "Daftar",
          submitting: "Mendaftar…",
          login: "Sudah punya akun? Masuk",
        },
      },
      login: {
        title: "Masuk",
        form: {
          email: "Email",
          password: "Kata sandi",
        },
        buttons: {
          submit: "Masuk",
          submitting: "Sedang masuk…",
          register: "Belum punya akun? Daftar",
        },
      },
      auth: {
        showPassword: "Tampilkan kata sandi",
        toasts: {
          success: "Berhasil masuk.",
        },
      },
      dashboard: {
        charts: {
          hourly: "Percakapan baru per jam",
          perDay: {
            title: "Percakapan hari ini: ",
          },
        },
        operators: {
          title: "Aktivitas operator",
          name: "Operator",
          open: "Terbuka",
          pending: "Menunggu",
          closed: "Selesai",
          total: "Total",
          lastActive: "Terakhir aktif",
        },
        states: {
          countLoading: "Memuat jumlah percakapan…",
          countError: "Jumlah percakapan gagal dimuat.",
          chartLoading: "Memuat percakapan hari ini…",
          chartError: "Percakapan hari ini gagal dimuat.",
          chartEmpty: "Belum ada percakapan baru hari ini.",
          operatorsLoading: "Memuat aktivitas operator…",
          operatorsError: "Aktivitas operator gagal dimuat.",
          operatorsEmpty: "Belum ada aktivitas operator.",
        },
        messages: {
          inAttendance: {
            title: "Sedang ditangani",
          },
          waiting: {
            title: "Menunggu",
          },
          closed: {
            title: "Selesai",
          },
        },
      },
      connections: {
        title: "Koneksi",
        status: {
          CONNECTED: "Terhubung",
          DISCONNECTED: "Terputus",
          OPENING: "Menghubungkan",
          PAIRING: "Memasangkan",
          TIMEOUT: "Waktu habis",
          qrcode: "Menunggu pemindaian QR",
          unknown: "Tidak diketahui",
        },
        toasts: {
          deleted: "Koneksi WhatsApp dihapus.",
        },
        confirmationModal: {
          deleteTitle: "Hapus koneksi",
          deleteMessage: "Hapus koneksi ini? Tindakan ini tidak dapat dibatalkan.",
          disconnectTitle: "Putuskan koneksi",
          disconnectMessage: "Putuskan koneksi? Anda perlu memindai kode QR lagi.",
        },
        buttons: {
          add: "Tambah WhatsApp",
          disconnect: "Putuskan koneksi",
          tryAgain: "Coba lagi",
          qrcode: "Kode QR",
          newQr: "Kode QR baru",
          connecting: "Menghubungkan",
        },
        toolTips: {
          disconnected: {
            title: "Sesi WhatsApp gagal dimulai",
            content:
              "Pastikan ponsel terhubung ke internet, lalu coba lagi atau minta kode QR baru.",
          },
          qrcode: {
            title: "Menunggu pemindaian kode QR",
            content:
              "Pilih Kode QR, lalu pindai kode dengan ponsel untuk memulai sesi.",
          },
          connected: {
            title: "Koneksi aktif",
          },
          timeout: {
            title: "Koneksi ke ponsel terputus",
            content:
              "Pastikan ponsel terhubung ke internet dan WhatsApp terbuka, atau pilih Putuskan koneksi untuk mendapat kode QR baru.",
          },
        },
        table: {
          name: "Nama",
          status: "Status",
          lastUpdate: "Terakhir diperbarui",
          default: "Bawaan",
          actions: "Tindakan",
          session: "Sesi",
        },
      },
      whatsappModal: {
        title: {
          add: "Tambah WhatsApp",
          edit: "Edit WhatsApp",
        },
        form: {
          name: "Nama",
          default: "Bawaan",
          farewellMessage: "Pesan penutup",
        },
        buttons: {
          okAdd: "Tambah",
          okEdit: "Simpan",
          cancel: "Batal",
        },
        success: "Koneksi WhatsApp disimpan.",
      },
      qrCode: {
        message: "Pindai kode QR untuk memulai sesi.",
        title: "Pindai kode QR WhatsApp",
        waiting: "Menunggu kode QR…",
      },
      contacts: {
        title: "Kontak",
        toasts: {
          deleted: "Kontak dihapus.",
        },
        searchPlaceholder: "Cari…",
        confirmationModal: {
          deleteTitle: "Hapus kontak",
          importTitlte: "Impor kontak",
          deleteMessage:
            "Hapus kontak ini? Semua percakapan terkait juga akan terhapus.",
          importMessage: "Impor semua kontak dari ponsel?",
        },
        buttons: {
          import: "Impor kontak",
          add: "Tambah kontak",
        },
        table: {
          name: "Nama",
          whatsapp: "WhatsApp",
          email: "Email",
          actions: "Tindakan",
        },
      },
      contactModal: {
        title: {
          add: "Tambah kontak",
          edit: "Edit kontak",
        },
        form: {
          mainInfo: "Detail kontak",
          extraInfo: "Informasi tambahan",
          name: "Nama",
          number: "Nomor WhatsApp",
          email: "Email",
          emailPlaceholder: "nama@contoh.id",
          extraName: "Nama kolom",
          extraValue: "Isi kolom",
        },
        buttons: {
          addExtraInfo: "Tambah informasi",
          okAdd: "Tambah",
          okEdit: "Simpan",
          cancel: "Batal",
        },
        success: "Kontak disimpan.",
      },
      quickAnswersModal: {
        title: {
          add: "Tambah balasan cepat",
          edit: "Edit balasan cepat",
        },
        form: {
          shortcut: "Pintasan",
          message: "Balasan cepat",
        },
        buttons: {
          okAdd: "Tambah",
          okEdit: "Simpan",
          cancel: "Batal",
        },
        success: "Balasan cepat disimpan.",
      },
      queueModal: {
        title: {
          add: "Tambah antrean",
          edit: "Edit antrean",
        },
        form: {
          name: "Nama",
          color: "Warna",
          greetingMessage: "Pesan sambutan",
        },
        buttons: {
          okAdd: "Tambah",
          okEdit: "Simpan",
          cancel: "Batal",
        },
        success: "Antrean disimpan.",
      },
      userModal: {
        title: {
          add: "Tambah pengguna",
          edit: "Edit pengguna",
        },
        form: {
          name: "Nama",
          email: "Email",
          password: "Kata sandi",
          profile: "Peran",
          whatsapp: "Koneksi bawaan",
        },
        buttons: {
          okAdd: "Tambah",
          okEdit: "Simpan",
          cancel: "Batal",
        },
        success: "Pengguna disimpan.",
        passwordVisibility: "Tampilkan atau sembunyikan kata sandi",
      },
      chat: {
        conversation: "Percakapan",
        backToInbox: "Kembali ke kotak masuk",
        ticketViews: "Tampilan percakapan",
        noTicketMessage: "Pilih percakapan untuk mulai mengobrol.",
      },
      ticketsManager: {
        buttons: {
          newTicket: "Baru",
          newConversation: "Percakapan baru",
        },
      },
      ticketsQueueSelect: {
        placeholder: "Antrean",
      },
      tickets: {
        toasts: {
          deleted: "Percakapan yang Anda buka telah dihapus.",
          deleteSuccess: "Percakapan dihapus.",
        },
        notification: {
          message: "Pesan dari",
        },
        tabs: {
          open: { title: "Kotak masuk" },
          closed: { title: "Selesai" },
          search: { title: "Cari" },
        },
        search: {
          placeholder: "Cari percakapan dan pesan",
        },
        buttons: {
          showAll: "Semua",
        },
      },
      transferTicketModal: {
        title: "Alihkan percakapan",
        fieldLabel: "Ketik untuk mencari pengguna",
        fieldQueueLabel: "Alihkan ke antrean",
        fieldConnectionLabel: "Alihkan ke koneksi",
        fieldQueuePlaceholder: "Pilih antrean",
        fieldConnectionPlaceholder: "Pilih koneksi",
        noOptions: "Tidak ada pengguna dengan nama ini",
        buttons: {
          ok: "Alihkan",
          cancel: "Batal",
        },
      },
      ticketsList: {
        pendingHeader: "Antrean",
        assignedHeader: "Sedang ditangani",
        noTicketsTitle: "Belum ada percakapan",
        noTicketsMessage: "Percakapan yang sesuai akan muncul di sini.",
        noSearchTitle: "Cari percakapan",
        noSearchMessage: "Cari berdasarkan kontak, nomor telepon, atau isi pesan.",
        noResultsTitle: "Tidak ada percakapan yang cocok",
        noResultsMessage: "Coba kata kunci lain atau ubah filter antrean.",
        loading: "Memuat percakapan",
        noQueue: "Tanpa antrean",
        assignedToYou: "Anda",
        assigned: "Ditugaskan",
        unassigned: "Belum ditugaskan",
        unread: "Belum dibaca: {{count}}",
        connectionTitle: "Koneksi yang sedang digunakan.",
        buttons: {
          accept: "Terima",
        },
      },
      newTicketModal: {
        title: "Buat percakapan",
        fieldLabel: "Ketik untuk mencari kontak",
        add: "Tambah",
        buttons: {
          ok: "Simpan",
          cancel: "Batal",
        },
      },
      mainDrawer: {
        navigation: "Navigasi ruang kerja",
        menu: "Menu",
        closeNavigation: "Tutup menu",
        collapseNavigation: "Ciutkan bilah samping",
        expandNavigation: "Perluas bilah samping",
        skip: "Lewati ke konten",
        listItems: {
          dashboard: "Dasbor",
          connections: "Koneksi",
          tickets: "Percakapan",
          contacts: "Kontak",
          quickAnswers: "Balasan Cepat",
          queues: "Antrean",
          administration: "Administrasi",
          users: "Pengguna",
          settings: "Pengaturan",
        },
        appBar: {
          darkMode: "Mode gelap",
          account: "Akun",
          user: {
            profile: "Profil",
            logout: "Keluar",
          },
        },
      },
      notifications: {
        noTickets: "Tidak ada notifikasi.",
        open: "Buka notifikasi",
      },
      queues: {
        title: "Antrean",
        table: {
          name: "Nama",
          color: "Warna",
          greeting: "Pesan sambutan",
          actions: "Tindakan",
        },
        buttons: {
          add: "Tambah antrean",
        },
        confirmationModal: {
          deleteTitle: "Hapus antrean",
          deleteMessage:
            "Hapus antrean ini? Tindakan ini tidak dapat dibatalkan. Percakapan tetap ada, tetapi tidak lagi berada dalam antrean.",
        },
        toasts: {
          deleted: "Antrean dihapus.",
        },
      },
      queueSelect: {
        inputLabel: "Antrean",
      },
      quickAnswers: {
        title: "Balasan Cepat",
        table: {
          shortcut: "Pintasan",
          message: "Balasan cepat",
          actions: "Tindakan",
        },
        buttons: {
          add: "Tambah balasan cepat",
        },
        toasts: {
          deleted: "Balasan cepat dihapus.",
        },
        searchPlaceholder: "Cari…",
        confirmationModal: {
          deleteTitle: "Hapus balasan cepat: ",
          deleteMessage: "Tindakan ini tidak dapat dibatalkan.",
        },
      },
      users: {
        title: "Pengguna",
        table: {
          name: "Nama",
          email: "Email",
          profile: "Peran",
          whatsapp: "Koneksi bawaan",
          actions: "Tindakan",
        },
        buttons: {
          add: "Tambah pengguna",
        },
        toasts: {
          deleted: "Pengguna dihapus.",
        },
        confirmationModal: {
          deleteTitle: "Hapus pengguna",
          deleteMessage:
            "Semua data pengguna ini akan dihapus. Percakapan yang masih terbuka akan dikembalikan ke antrean.",
        },
      },
      settings: {
        success: "Pengaturan disimpan.",
        title: "Pengaturan",
        loading: "Memuat pengaturan…",
        denied: "Hanya admin yang dapat melihat pengaturan.",
        loadError: "Pengaturan gagal dimuat.",
        sections: {
          account: "Pembuatan akun",
          integration: "Integrasi API",
          reply: "Balasan di luar jam layanan",
          hours: "Jam layanan",
        },
        fields: {
          token: "Token API",
          autoReply: "Balasan otomatis",
          replyMessage: "Isi balasan",
          start: "Mulai (HH:mm)",
          end: "Selesai (HH:mm)",
          days: "Hari layanan",
          offset: "Selisih UTC (menit)",
          daysHelp: "Pisahkan hari dengan koma. 0 untuk Minggu, 6 untuk Sabtu.",
          offsetHelp: "Gunakan 420 untuk UTC+7 atau -60 untuk UTC-1.",
        },
        settings: {
          userCreation: {
            name: "Pembuatan akun pengguna",
            options: {
              enabled: "Aktif",
              disabled: "Nonaktif",
            },
          },
        },
      },
      messagesList: {
        header: {
          assignedTo: "Ditugaskan kepada:",
          unassigned: "Belum ditugaskan",
          status: { open: "Terbuka", pending: "Menunggu", closed: "Selesai" },
          buttons: {
            return: "Kembalikan",
            resolve: "Selesaikan",
            reopen: "Buka kembali",
            accept: "Terima",
          },
        },
        ack: {
          pending: "Mengirim",
          sent: "Terkirim",
          acknowledged: "Terkonfirmasi",
          read: "Dibaca",
        },
        media: { openLocation: "Buka lokasi", startChat: "Mulai percakapan", download: "Unduh" },
      },
      messagesInput: {
        actions: "Tindakan pesan",
        placeholderOpen: "Ketik pesan atau tekan ''/'' untuk memakai balasan cepat.",
        placeholderClosed: "Buka kembali atau terima percakapan ini untuk mengirim pesan.",
        signMessage: "Tanda tangan",
        signOn: "Tanda tangan aktif",
        signOff: "Tanda tangan nonaktif",
        editor: "Pesan",
        emoji: "Emoji",
        attach: "Lampirkan berkas",
        quickAnswers: "Balasan cepat",
        cancelReply: "Batalkan balasan",
        cancelAttachment: "Batalkan lampiran",
        sendAttachment: "Kirim lampiran",
        record: "Rekam suara",
        cancelRecording: "Batalkan rekaman",
        sendRecording: "Kirim rekaman",
        send: "Kirim pesan",
        sending: "Mengirim",
        recordingReady: "Rekaman siap dikirim",
        recordingTooShort: "Rekaman terlalu singkat untuk dikirim.",
        deliveryUnknown: "Pengiriman belum bisa dipastikan. Periksa percakapan sebelum mengirim ulang.",
      },
      contactDrawer: {
        header: "Detail kontak",
        buttons: {
          close: "Tutup detail kontak",
          edit: "Edit kontak",
        },
        extraInfo: "Informasi lain",
        ticket: "Detail percakapan",
        ticketNumber: "Nomor percakapan",
        status: "Status",
        queue: "Antrean",
        assignee: "Petugas",
        removeAttribute: "Hapus kolom informasi {{index}}",
      },
      ticketOptionsMenu: {
        actions: "Tindakan",
        delete: "Hapus",
        transfer: "Alihkan",
        confirmationModal: {
          title: "Hapus percakapan #",
          titleFrom: "dari kontak ",
          message: "Semua pesan dalam percakapan ini akan dihapus.",
        },
        buttons: {
          delete: "Hapus",
          cancel: "Batal",
        },
      },
      confirmationModal: {
        buttons: {
          confirm: "OK",
          cancel: "Batal",
        },
      },
      messageOptionsMenu: {
        delete: "Hapus",
        reply: "Balas",
        retryMedia: "Coba unduh media lagi",
        retryingMedia: "Mengunduh media…",
        addReaction: "Beri reaksi",
        changeReaction: "Ganti reaksi ke",
        removeReaction: "Hapus reaksi Anda",
        sendingReaction: "Mengirim reaksi…",
        ownReaction: "Anda",
        confirmationModal: {
          title: "Hapus pesan?",
          message: "Tindakan ini tidak dapat dibatalkan.",
        },
        options: "Opsi pesan",
      },
      backendErrors: {
        ERR_NO_OTHER_WHATSAPP: "Harus ada setidaknya satu koneksi WhatsApp bawaan.",
        ERR_NO_DEF_WAPP_FOUND: "Koneksi WhatsApp bawaan tidak ditemukan. Periksa halaman Koneksi.",
        ERR_WAPP_NOT_INITIALIZED: "Sesi WhatsApp ini belum aktif. Periksa halaman Koneksi.",
        ERR_WAPP_CHECK_CONTACT: "Kontak WhatsApp tidak dapat diperiksa. Periksa halaman Koneksi.",
        ERR_WAPP_INVALID_CONTACT: "Nomor WhatsApp ini tidak valid.",
        ERR_WAPP_DOWNLOAD_MEDIA: "Media gagal diunduh dari WhatsApp. Periksa halaman Koneksi.",
        ERR_INVALID_CREDENTIALS: "Gagal masuk. Coba lagi.",
        ERR_SENDING_WAPP_MSG: "Pesan WhatsApp gagal dikirim. Periksa halaman Koneksi.",
        ERR_INVALID_REACTION: "Pilih satu emoji untuk memberi reaksi.",
        ERR_REACTION_UNAVAILABLE: "Pesan ini tidak dapat diberi reaksi.",
        ERR_SENDING_REACTION: "Reaksi gagal dikirim ke WhatsApp.",
        ERR_DELETE_WAPP_MSG: "Pesan tidak dapat dihapus dari WhatsApp.",
        ERR_OTHER_OPEN_TICKET: "Kontak ini sudah memiliki percakapan terbuka.",
        ERR_SESSION_EXPIRED: "Sesi berakhir. Silakan masuk kembali.",
        ERR_USER_CREATION_DISABLED: "Admin menonaktifkan pembuatan akun pengguna.",
        ERR_NO_PERMISSION: "Anda tidak memiliki izin untuk mengakses data ini.",
        MEDIA_RETRY_NOT_AVAILABLE: "Media pada pesan ini tidak dapat dipulihkan.",
        MEDIA_RETRY_EXPIRED: "Masa pemulihan media telah berakhir. Minta pengirim mengirimnya lagi.",
        MEDIA_RETRY_IN_PROGRESS: "Media sedang diunduh.",
        MEDIA_RETRY_TIMEOUT: "Waktu unduh media habis. Coba lagi.",
        MEDIA_RETRY_FAILED: "Media gagal diunduh. Coba lagi atau minta pengirim mengirimnya lagi.",
        ERR_DUPLICATED_CONTACT: "Sudah ada kontak dengan nomor ini.",
        ERR_NO_SETTING_FOUND: "Pengaturan dengan ID ini tidak ditemukan.",
        ERR_NO_CONTACT_FOUND: "Kontak dengan ID ini tidak ditemukan.",
        ERR_NO_TICKET_FOUND: "Percakapan dengan ID ini tidak ditemukan.",
        ERR_NO_USER_FOUND: "Pengguna dengan ID ini tidak ditemukan.",
        ERR_NO_WAPP_FOUND: "Koneksi WhatsApp dengan ID ini tidak ditemukan.",
        ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED: "Koneksi lokal terputus. WhatsApp belum mengonfirmasi pelepasan perangkat.",
        ERR_CREATING_MESSAGE: "Pesan gagal disimpan.",
        ERR_CREATING_TICKET: "Percakapan gagal dibuat.",
        ERR_FETCH_WAPP_MSG: "Pesan gagal diambil dari WhatsApp. Pesan mungkin sudah terlalu lama.",
        ERR_QUEUE_COLOR_ALREADY_EXISTS: "Warna ini sudah digunakan. Pilih warna lain.",
        ERR_WAPP_GREETING_REQUIRED: "Pesan sambutan wajib diisi jika ada lebih dari satu antrean.",
      },
      validation: {
        required: "Wajib diisi.",
        tooShort: "Terlalu pendek.",
        tooLong: "Terlalu panjang.",
        email: "Masukkan alamat email yang valid.",
        colorRequired: "Pilih warna.",
      },
      roles: {
        admin: "Admin",
        user: "Pengguna",
      },
      errors: {
        generic: "Terjadi kesalahan. Coba lagi.",
      },
      media: {
        image: "Gambar",
        openPreview: "Buka pratinjau gambar",
        preview: "Pratinjau gambar",
        imageLoading: "Memuat gambar…",
        imageError: "Gambar tidak bisa dimuat.",
        rotateLeft: "Putar kiri",
        rotateRight: "Putar kanan",
        zoomIn: "Perbesar",
        zoomOut: "Perkecil",
        downloadOriginal: "Unduh asli",
        downloadRotated: "Unduh hasil putar",
        preparingDownload: "Menyiapkan unduhan…",
        downloadRotatedError: "Unduhan hasil putar gagal. Coba lagi atau unduh file asli.",
        closePreview: "Tutup",
      },
      autocomplete: {
        loading: "Memuat…",
        noOptions: "Tidak ada pilihan",
        clear: "Hapus pilihan",
        open: "Buka pilihan",
        close: "Tutup pilihan",
      },
      toast: {
        close: "Tutup pemberitahuan",
      },
      emojiPicker: {
        title: "Pilih emoji",
        search: "Cari emoji",
        clear: "Hapus pencarian",
        notfound: "Emoji tidak ditemukan",
        categorieslabel: "Kategori emoji",
        categories: {
          search: "Hasil pencarian",
          recent: "Terakhir digunakan",
          people: "Senyum dan orang",
          nature: "Hewan dan alam",
          foods: "Makanan dan minuman",
          activity: "Aktivitas",
          places: "Perjalanan dan tempat",
          objects: "Benda",
          symbols: "Simbol",
          flags: "Bendera",
          custom: "Emoji khusus",
        },
      },
    },
  },
};

export { messages };

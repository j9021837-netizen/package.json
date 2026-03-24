// ETERNO TICKET BOTU - main.js
const {
  Client, GatewayIntentBits, SlashCommandBuilder, PermissionFlagsBits,
  ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle, REST, Routes
} = require('discord.js');

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const YETKILI_ROL_ID = process.env.YETKILI_ROL_ID;
const KATEGORI_ID = process.env.TICKET_KATEGORI_ID;

if (!TOKEN) { console.error('❌ DISCORD_BOT_TOKEN bulunamadı!'); process.exit(1); }
if (!YETKILI_ROL_ID) { console.error('❌ YETKILI_ROL_ID bulunamadı!'); process.exit(1); }
if (!KATEGORI_ID) { console.error('❌ TICKET_KATEGORI_ID bulunamadı!'); process.exit(1); }

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMembers, GatewayIntentBits.MessageContent]
});

const commands = [
  new SlashCommandBuilder().setName('panel').setDescription('Ticket panelini bu kanala gönderir').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder().setName('kapat').setDescription('Ticket kanalını kapat')
];

client.once('ready', async () => {
  console.log(`🔥 ${client.user.tag} olarak giriş yapıldı!`);
  console.log('⚡ ETERNO Çetesi Ticket Sistemi Aktif!');
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  const commandJSON = commands.map(cmd => cmd.toJSON());
  for (const guild of client.guilds.cache.values()) {
    try {
      await rest.put(Routes.applicationGuildCommands(client.user.id, guild.id), { body: commandJSON });
      console.log(`✅ [${guild.name}] Komutlar kaydedildi!`);
    } catch (err) { console.error(`❌ [${guild.name}] Komut hatası:`, err); }
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'panel') {
    const panelEmbed = new EmbedBuilder()
      .setColor(0xff0000)
      .setTitle('🔥 ETERNO ÇETESİ - DESTEK MERKEZİ 🔥')
      .setDescription('**Çete yöneticileriyle görüşmek mi istiyorsun?**\n\nAşağıdaki butona tıklayarak özel bir ticket kanalı açabilirsin.\nYöneticilerimiz en kısa sürede sana yardımcı olacak.\n\n> 📌 Sadece gerçek konular için ticket açın.')
      .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
      .setFooter({ text: 'ETERNO Çetesi | Güvenlik ve Saygı Önceliğimizdir' })
      .setTimestamp();
    const ticketButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_ac').setLabel('🎫 Ticket Aç').setStyle(ButtonStyle.Danger)
    );
    await interaction.channel.send({ embeds: [panelEmbed], components: [ticketButton] });
    await interaction.reply({ content: '✅ Panel gönderildi!', ephemeral: true });
  }

  if (interaction.commandName === 'kapat') {
    if (!interaction.channel.name.startsWith('ticket-'))
      return interaction.reply({ content: '❌ Sadece ticket kanallarında kullanılabilir!', ephemeral: true });
    const onayEmbed = new EmbedBuilder().setColor(0xffa500).setTitle('⚠️ Görüşmeyi Kapat').setDescription('Bu ticket kanalını kapatmak istediğine emin misin?');
    const onayRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('onay_kapat').setLabel('✅ Evet, Kapat').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('iptal').setLabel('❌ İptal').setStyle(ButtonStyle.Secondary)
    );
    await interaction.reply({ embeds: [onayEmbed], components: [onayRow] });
  }
});

client.on('interactionCreate', async interaction => {
  if (interaction.isButton() && interaction.customId === 'ticket_ac') {
    const modal = new ModalBuilder().setCustomId('ticket_modal').setTitle('🎫 Ticket Oluştur');
    const konuInput = new TextInputBuilder().setCustomId('konu_input').setLabel('Görüşme konunu yaz').setStyle(TextInputStyle.Short).setPlaceholder('Örnek: Çeteye katılmak istiyorum').setRequired(true).setMaxLength(100);
    modal.addComponents(new ActionRowBuilder().addComponents(konuInput));
    await interaction.showModal(modal);
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId === 'ticket_modal') {
    const konu = interaction.fields.getTextInputValue('konu_input');
    const uye = interaction.user;
    const guild = interaction.guild;
    const mevcutKanal = guild.channels.cache.find(ch => ch.name === `ticket-${uye.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`);
    if (mevcutKanal) return interaction.reply({ content: `❌ Zaten açık bir ticketin var: ${mevcutKanal}`, ephemeral: true });
    await interaction.deferReply({ ephemeral: true });
    try {
      const member = await guild.members.fetch(uye.id);
      const yetkiliRol = await guild.roles.fetch(YETKILI_ROL_ID);
      if (!yetkiliRol) return interaction.editReply({ content: '❌ Yetkili rol bulunamadı!' });
      const ticketKanali = await guild.channels.create({
        name: `ticket-${uye.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        type: ChannelType.GuildText,
        parent: KATEGORI_ID,
        permissionOverwrites: [
          { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: member, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
          { id: yetkiliRol, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }
        ]
      });
      const eternoEmbed = new EmbedBuilder()
        .setColor(0xff0000)
        .setTitle('🔥 ETERNO ÇETESİ - ÖZEL GÖRÜŞME 🔥')
        .setDescription(`**Hoş geldin ${uye}!**\n\nÇete yöneticilerin biri en kısa sürede sana yardımcı olacak.\n\n**📋 Konu:** ${konu}\n**⏰ Açılış:** <t:${Math.floor(Date.now() / 1000)}:R>`)
        .setThumbnail(guild.iconURL({ dynamic: true }))
        .setFooter({ text: 'ETERNO Çetesi | Güvenlik ve Saygı Önceliğimizdir' })
        .setTimestamp();
      const kapatButton = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('kapat_ticket').setLabel('🚪 Görüşmeyi Kapat').setStyle(ButtonStyle.Danger));
      await ticketKanali.send({ content: `<@${uye.id}> | <@&${YETKILI_ROL_ID}>`, embeds: [eternoEmbed], components: [kapatButton] });
      await interaction.editReply({ content: `✅ Ticket kanalın oluşturuldu: ${ticketKanali}` });
    } catch (err) {
      console.error('❌ Ticket hatası:', err);
      await interaction.editReply({ content: '❌ Hata oluştu. Bot izinlerini kontrol edin.' });
    }
    return;
  }

  if (interaction.isButton()) {
    if (interaction.customId === 'kapat_ticket' || interaction.customId === 'onay_kapat') {
      const kapatEmbed = new EmbedBuilder().setColor(0x00ff00).setTitle('🔒 Görüşme Sonlandırıldı').setDescription(`Kanal 5 saniye sonra silinecek...\nKapatan: ${interaction.user}`);
      await interaction.reply({ embeds: [kapatEmbed] });
      setTimeout(() => interaction.channel.delete().catch(console.error), 5000);
    }
    if (interaction.customId === 'iptal') {
      await interaction.update({ content: '❌ Kapatma iptal edildi.', embeds: [], components: [] });
    }
  }
});

client.on('error', err => console.error('❌ İstemci hatası:', err));
process.on('unhandledRejection', err => console.error('❌ İşlenmeyen hata:', err));
client.login(TOKEN);
import { Database, EmailConfig } from './database';

export class EmailService {
  private database: Database;
  private nodemailer: any = null;

  constructor(database: Database) {
    this.database = database;
    // 动态加载 nodemailer（如果可用）
    try {
      this.nodemailer = require('nodemailer');
    } catch (error) {
      console.warn('nodemailer not available, email functionality will be disabled');
    }
  }

  /**
   * 测试邮件服务器连接
   */
  async testEmailConnection(config: EmailConfig): Promise<{ success: boolean; message: string }> {
    console.log('[EmailService] testEmailConnection called');
    if (!this.nodemailer) {
      console.error('[EmailService] nodemailer not available');
      return { success: false, message: 'nodemailer 未安装，请运行 npm install nodemailer' };
    }

    if (!config.smtpHost || !config.smtpUser || !config.fromEmail) {
      console.error('[EmailService] Missing required config fields');
      return { success: false, message: '请填写完整的SMTP配置信息' };
    }

    try {
      console.log('[EmailService] Creating transporter with config:', {
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpSecure,
        user: config.smtpUser,
        fromEmail: config.fromEmail,
      });
      const transporter = this.createTransporter(config);
      console.log('[EmailService] Verifying connection...');
      await transporter.verify();
      console.log('[EmailService] Connection verified successfully');
      return { success: true, message: '邮件服务器连接成功' };
    } catch (error: any) {
      console.error('[EmailService] Connection test failed:', error);
      const errorMessage = error.message || String(error);
      return { 
        success: false, 
        message: `邮件服务器连接失败: ${errorMessage}` 
      };
    }
  }

  /**
   * 发送测试邮件
   */
  async sendTestEmail(config: EmailConfig, toEmail: string): Promise<{ success: boolean; message: string }> {
    console.log('[EmailService] sendTestEmail called, to:', toEmail);
    if (!this.nodemailer) {
      console.error('[EmailService] nodemailer not available');
      return { success: false, message: 'nodemailer 未安装' };
    }

    if (!config.smtpHost || !config.smtpUser || !config.fromEmail) {
      console.error('[EmailService] Missing required config fields');
      return { success: false, message: '请填写完整的SMTP配置信息' };
    }

    if (!toEmail || !toEmail.includes('@')) {
      console.error('[EmailService] Invalid email address:', toEmail);
      return { success: false, message: '请输入有效的邮箱地址' };
    }

    try {
      console.log('[EmailService] Creating transporter...');
      const transporter = this.createTransporter(config);
      const mailOptions = {
        from: `"${config.fromName || 'SystemListen'}" <${config.fromEmail}>`,
        to: toEmail,
        subject: 'SystemListen 邮件测试',
        html: `
          <h2>邮件测试</h2>
          <p>这是一封来自 SystemListen 系统的测试邮件。</p>
          <p>如果您收到这封邮件，说明邮件配置已成功。</p>
          <p>发送时间: ${new Date().toLocaleString('zh-CN')}</p>
        `,
      };
      console.log('[EmailService] Sending mail with options:', { ...mailOptions, from: mailOptions.from });
      const info = await transporter.sendMail(mailOptions);
      console.log('[EmailService] Mail sent successfully, messageId:', info.messageId);
      return { 
        success: true, 
        message: `测试邮件发送成功！邮件ID: ${info.messageId}` 
      };
    } catch (error: any) {
      console.error('[EmailService] Send test email failed:', error);
      const errorMessage = error.message || String(error);
      return { 
        success: false, 
        message: `发送测试邮件失败: ${errorMessage}` 
      };
    }
  }

  /**
   * 发送应用使用限制达到通知
   */
  async sendLimitReachedNotification(
    appName: string,
    appId: string,
    limitType: 'duration' | 'count' | 'time',
    currentValue: number,
    limitValue: number
  ): Promise<void> {
    const config = await this.database.getEmailConfig();
    if (!config || !config.notifyOnLimitReached) {
      return;
    }

    const admins = await this.database.getAdminUsers();
    if (admins.length === 0) {
      console.log('No admin users with email configured');
      return;
    }

    if (!this.nodemailer) {
      console.warn('nodemailer not available, cannot send email');
      return;
    }

    try {
      const transporter = this.createTransporter(config);
      const limitTypeText = {
        duration: '使用时长',
        count: '使用次数',
        time: '时间段',
      }[limitType];

      const adminEmails = admins.map(admin => admin.email).filter(Boolean) as string[];

      if (adminEmails.length === 0) {
        console.log('No admin emails available');
        return;
      }

      await transporter.sendMail({
        from: `"${config.fromName || 'SystemListen'}" <${config.fromEmail}>`,
        to: adminEmails.join(', '),
        subject: `应用使用限制提醒 - ${appName}`,
        html: `
          <h2>应用使用限制提醒</h2>
          <p>应用 <strong>${appName}</strong> 已达到使用限制。</p>
          <ul>
            <li><strong>限制类型:</strong> ${limitTypeText}</li>
            <li><strong>当前值:</strong> ${this.formatLimitValue(limitType, currentValue)}</li>
            <li><strong>限制值:</strong> ${this.formatLimitValue(limitType, limitValue)}</li>
            <li><strong>应用ID:</strong> ${appId}</li>
          </ul>
          <p>发送时间: ${new Date().toLocaleString('zh-CN')}</p>
        `,
      });

      console.log(`Limit reached notification sent to ${adminEmails.length} admin(s)`);
    } catch (error) {
      console.error('Failed to send limit reached notification:', error);
    }
  }

  /**
   * 发送应用启动通知
   */
  async sendAppLaunchNotification(appName: string, appId: string, username?: string): Promise<void> {
    const config = await this.database.getEmailConfig();
    if (!config || !config.notifyOnAppLaunch) {
      return;
    }

    const admins = await this.database.getAdminUsers();
    if (admins.length === 0) {
      console.log('No admin users with email configured');
      return;
    }

    if (!this.nodemailer) {
      console.warn('nodemailer not available, cannot send email');
      return;
    }

    try {
      const transporter = this.createTransporter(config);
      const adminEmails = admins.map(admin => admin.email).filter(Boolean) as string[];

      if (adminEmails.length === 0) {
        console.log('No admin emails available');
        return;
      }

      await transporter.sendMail({
        from: `"${config.fromName || 'SystemListen'}" <${config.fromEmail}>`,
        to: adminEmails.join(', '),
        subject: `应用启动通知 - ${appName}`,
        html: `
          <h2>应用启动通知</h2>
          <p>应用 <strong>${appName}</strong> 已被启动。</p>
          <ul>
            <li><strong>应用名称:</strong> ${appName}</li>
            <li><strong>应用ID:</strong> ${appId}</li>
            ${username ? `<li><strong>用户:</strong> ${username}</li>` : ''}
            <li><strong>启动时间:</strong> ${new Date().toLocaleString('zh-CN')}</li>
          </ul>
        `,
      });

      console.log(`App launch notification sent to ${adminEmails.length} admin(s)`);
    } catch (error) {
      console.error('Failed to send app launch notification:', error);
    }
  }

  /**
   * 创建邮件传输器
   */
  private createTransporter(config: EmailConfig) {
    if (!this.nodemailer) {
      throw new Error('nodemailer not available');
    }

    return this.nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure, // true for 465, false for other ports
      auth: {
        user: config.smtpUser,
        pass: config.smtpPassword,
      },
    });
  }

  /**
   * 格式化限制值
   */
  private formatLimitValue(type: 'duration' | 'count' | 'time', value: number): string {
    if (type === 'duration') {
      const hours = Math.floor(value / 3600);
      const minutes = Math.floor((value % 3600) / 60);
      const seconds = value % 60;
      if (hours > 0) {
        return `${hours}小时${minutes}分钟${seconds}秒`;
      } else if (minutes > 0) {
        return `${minutes}分钟${seconds}秒`;
      } else {
        return `${seconds}秒`;
      }
    } else if (type === 'count') {
      return `${value}次`;
    } else {
      return `${value}`;
    }
  }
}


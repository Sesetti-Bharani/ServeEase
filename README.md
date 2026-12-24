# 🛠️ ServeEase – Local Service Booking Platform

ServeEase is a responsive web application designed to connect customers with local service providers. It simplifies the process of finding professionals, booking services, managing appointments and tracking service requests.

This project was developed as part of my internship to gain practical experience in frontend web development.

## 🚀 Features

### Customer
- Customer registration and login
- Search services by name, category or location
- View service provider profiles
- Book and cancel services
- Track booking status
- View booking history
- Receive booking notifications
- Estimate service costs

### Service Provider
- Provider registration and login
- Admin approval for new accounts
- Accept or reject booking requests
- Update service status
- Manage weekly availability
- Pause or resume service listings
- Upload profile photo and certificate

### Admin
- Dedicated admin dashboard
- Manage customer and provider accounts
- Approve or reject provider registrations
- Add and delete accounts
- Enable or disable provider listings
- Monitor bookings
- Reset demo data

### Additional Features
- Responsive user interface
- Dark and light modes
- English, Hindi and Telugu language options
- Customer profile settings
- Forgot password demonstration
- FAQ and contact sections
- Interactive animations

## 💻 Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling, animations and responsive design |
| JavaScript | Application functionality and interactions |
| LocalStorage | Browser-based data storage |
| SessionStorage | Demo login session management |
| GitHub Pages | Website hosting |

## 🔑 Demo Login Credentials

Use the following credentials to explore the different dashboards.

| Account Type | Login ID | Password |
|---|---|---|
| Customer | C-1001 | CustomerDemo1! |
| Service Provider | P-0001 | ProviderDemo1! |
| Admin | A-1001 | AdminDemo1! |

The default service provider is Rahul Sharma, who offers plumbing services.

New customers and service providers can also register through the website. Newly registered providers require admin approval before logging in.

## 📋 Available Services

- Plumbing
- Electrical
- Cleaning
- AC Repair
- Painting
- Carpentry
- Nutrition

## 🔄 Booking Workflow

Customer Login → Search Service → Select Provider → Book Service → Provider Accepts Request → On the Way → In Progress → Completed

## 📂 Project Structure

```text
ServeEase/
├── index.html
├── login.html
├── forgot-password.html
├── customer.html
├── provider.html
├── admin.html
├── style.css
├── auth.css
├── dashboard.css
├── app.js
├── auth.js
├── customer.js
├── provider.js
├── admin.js
├── alerts.js
├── language.js
├── assets/
└── README.md
```

## ⚙️ How to Run

1. Download or clone this repository.
2. Open the project folder in Visual Studio Code.
3. Install the Live Server extension.
4. Open `index.html` using Live Server.
5. Select an account type and sign in using the demo credentials.

## 🌐 Live Demo

The application can be accessed through GitHub Pages once deployment is enabled.

## 🔒 Project Limitations

ServeEase is currently a frontend prototype.

- Data is stored locally in the browser.
- No backend server or external database is connected.
- Accounts and bookings are not synchronized across devices.
- Authentication is intended for demonstration purposes only.
- Forgot password uses a simulated OTP process.
- Real email notifications and online payments are not implemented.
- Some features are still undergoing testing.

Please use fictional personal information while testing the application.

## 🔮 Future Enhancements

- Backend and database integration
- Secure user authentication
- Real-time notifications
- Email-based OTP verification
- Online payment integration
- Customer ratings and reviews
- Location-based provider recommendations

## 👨‍💻 Developer

Developed as an individual internship project by a B.Tech Computer Science and Engineering student at IIIT Sonepat.

## 📌 Project Status

Frontend prototype developed. Testing and further improvements are in progress.

---

**ServeEase – Home Services, Made Easy.**

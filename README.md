/server
│
├── config/
│   ├── db.js
│   ├── env.js
│
├── models/
│   ├── User.js
│   ├── Hospital.js
│   ├── Doctor.js
│   ├── Patient.js
│   ├── Appointment.js
│   ├── Prescription.js
│   ├── Inventory.js
│   ├── Bill.js
│   ├── Message.js
│   ├── Record.js
│   ├── Bed.js
│
├── routes/
│   ├── auth.routes.js
│   ├── hospital.routes.js
│   ├── doctor.routes.js
│   ├── patient.routes.js
│   ├── appointment.routes.js
│   ├── prescription.routes.js
│   ├── inventory.routes.js
│   ├── billing.routes.js
│   ├── chat.routes.js
│   ├── ai.routes.js
│   ├── record.routes.js
│   ├── bed.routes.js
│
├── controllers/
│   ├── auth.controller.js
│   ├── hospital.controller.js
│   ├── doctor.controller.js
│   ├── patient.controller.js
│   ├── appointment.controller.js
│   ├── prescription.controller.js
│   ├── inventory.controller.js
│   ├── billing.controller.js
│   ├── chat.controller.js
│   ├── ai.controller.js
│
├── services/
│   ├── auth.service.js
│   ├── billing.service.js
│   ├── inventory.service.js
│   ├── ai.service.js
│
├── middleware/
│   ├── auth.middleware.js
│   ├── role.middleware.js
│   ├── hospital.middleware.js
│   ├── error.middleware.js
│   ├── validate.middleware.js
│
├── validators/
│   ├── auth.validator.js
│   ├── hospital.validator.js
│
├── utils/
│   ├── jwt.js
│   ├── generateReceipt.js
│   ├── socket.js
│
├── socket/
│   ├── socket.js
│
├── .env
├── server.js
└── package.json
